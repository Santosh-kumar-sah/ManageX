import { withTenantTransaction } from '../database/transaction.js';
import { ConflictError, NotFoundError } from '../common/errors.js';
import { recordAuditEvent } from '../audit/auditService.js';

function invitationForStaff(row) {
  return {
    id: row.id,
    email: row.invited_email,
    status: row.status,
    expiresAt: row.expires_at.toISOString(),
    acceptedAt: row.accepted_at?.toISOString() || null,
    createdAt: row.created_at.toISOString(),
  };
}

async function requirePrivateHackathon(client, organisationId, eventId, lock = false) {
  const result = await client.query(
    `SELECT id, title, visibility, event_type, status FROM events
     WHERE organisation_id = $1 AND id = $2 ${lock ? 'FOR UPDATE' : ''}`,
    [organisationId, eventId]
  );
  if (!result.rows.length) throw new NotFoundError('Event not found.', 'EVENT_NOT_FOUND');
  const event = result.rows[0];
  if (event.visibility !== 'private' || event.event_type !== 'hackathon') {
    throw new ConflictError('External invitations are available for private hackathons.', 'INVITATIONS_UNAVAILABLE');
  }
  if (['cancelled', 'archived'].includes(event.status)) {
    throw new ConflictError('This event no longer accepts invitations.', 'INVITATIONS_CLOSED');
  }
  return event;
}

export async function inviteExternalParticipant(organisationId, eventId, email, actorUserId) {
  const normalizedEmail = email.trim().toLowerCase();
  return withTenantTransaction({ organisationId, userId: actorUserId }, async (client) => {
    const event = await requirePrivateHackathon(client, organisationId, eventId, true);
    if (event.status !== 'published') {
      throw new ConflictError('Publish the hackathon before sending participant invitations.', 'INVITATIONS_CLOSED');
    }
    const existing = await client.query(
      `SELECT * FROM event_participant_invitations
       WHERE organisation_id = $1 AND event_id = $2 AND invited_email = $3 FOR UPDATE`,
      [organisationId, eventId, normalizedEmail]
    );
    if (existing.rows[0]?.status === 'accepted') {
      throw new ConflictError('This participant has already accepted an invitation.', 'INVITATION_ACCEPTED');
    }
    const result = existing.rows.length
      ? await client.query(
        `UPDATE event_participant_invitations
         SET status = 'pending', expires_at = now() + interval '7 days',
             invited_by_id = $2, accepted_user_id = NULL, accepted_at = NULL,
             updated_at = now() WHERE id = $1 RETURNING *`,
        [existing.rows[0].id, actorUserId]
      )
      : await client.query(
        `INSERT INTO event_participant_invitations
           (organisation_id, event_id, invited_email, invited_by_id, expires_at)
         VALUES ($1, $2, $3, $4, now() + interval '7 days') RETURNING *`,
        [organisationId, eventId, normalizedEmail, actorUserId]
      );
    let invitation = result.rows[0];
    const registered = await client.query(
      `SELECT u.id FROM users u
       JOIN event_registrations r ON r.user_id = u.id AND r.event_id = $2
       WHERE lower(u.email) = $1 AND u.status = 'active'
         AND u.email_verified_at IS NOT NULL AND r.status = 'registered'`,
      [normalizedEmail, eventId]
    );
    if (registered.rows.length) {
      const accepted = await client.query(
        `UPDATE event_participant_invitations
         SET status = 'accepted', accepted_user_id = $2, accepted_at = now(), updated_at = now()
         WHERE id = $1 RETURNING *`,
        [invitation.id, registered.rows[0].id]
      );
      invitation = accepted.rows[0];
    }
    await recordAuditEvent({ organisationId, actorId: actorUserId,
      action: 'event.participant.invited', entityType: 'event', entityId: eventId,
      metadata: { invitedEmail: normalizedEmail, invitationId: invitation.id }, client });
    return { invitation: invitationForStaff(invitation), eventTitle: event.title };
  });
}

export async function listExternalParticipantInvitations(organisationId, eventId) {
  return withTenantTransaction({ organisationId }, async (client) => {
    await requirePrivateHackathon(client, organisationId, eventId);
    const result = await client.query(
      `SELECT * FROM event_participant_invitations
       WHERE organisation_id = $1 AND event_id = $2 ORDER BY created_at DESC LIMIT 100`,
      [organisationId, eventId]
    );
    return result.rows.map(invitationForStaff);
  });
}

export async function revokeExternalParticipantInvitation(organisationId, eventId, invitationId, actorUserId) {
  return withTenantTransaction({ organisationId, userId: actorUserId }, async (client) => {
    await requirePrivateHackathon(client, organisationId, eventId);
    const result = await client.query(
      `UPDATE event_participant_invitations SET status = 'revoked', updated_at = now()
       WHERE id = $1 AND organisation_id = $2 AND event_id = $3 AND status <> 'revoked'
       RETURNING *`,
      [invitationId, organisationId, eventId]
    );
    if (!result.rows.length) throw new NotFoundError('Invitation not found.', 'INVITATION_NOT_FOUND');
    const invitation = result.rows[0];
    await recordAuditEvent({ organisationId, actorId: actorUserId,
      action: 'event.participant.invitation_revoked', entityType: 'event', entityId: eventId,
      metadata: { invitedEmail: invitation.invited_email, invitationId }, client });
    return invitationForStaff(invitation);
  });
}

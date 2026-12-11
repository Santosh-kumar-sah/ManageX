import { AuthorizationError } from '../common/errors.js';
import { withSystemTransaction } from '../database/transaction.js';

/** Private events are limited to members and accepted, event-scoped invitees. */
export async function assertPrivateEventAccess(client, organisationId, eventId, visibility, userId) {
  if (visibility !== 'private') return;
  const access = await client.query(
    `SELECT 1 FROM organisation_memberships
     WHERE organisation_id = $1 AND user_id = $3 AND status = 'active'
     UNION ALL
     SELECT 1 FROM event_participant_invitations
     WHERE organisation_id = $1 AND event_id = $2
       AND accepted_user_id = $3 AND status = 'accepted'
     UNION ALL
     SELECT 1 FROM event_team_invitations i
     JOIN event_team_members m ON m.team_id = i.team_id AND m.user_id = $3
     WHERE i.organisation_id = $1 AND i.event_id = $2
       AND i.invited_user_id = $3 AND i.status = 'accepted'
     LIMIT 1`,
    [organisationId, eventId, userId]
  );
  if (!access.rows.length) {
    throw new AuthorizationError('This private event requires an invitation.', 'PRIVATE_EVENT_ACCESS_DENIED');
  }
}

/** Registration may accept a valid email invitation or an existing membership. */
export async function getPrivateRegistrationInvitation(client, event, userId) {
  if (event.visibility !== 'private') return null;
  const membership = await client.query(
    `SELECT 1 FROM organisation_memberships
     WHERE organisation_id = $1 AND user_id = $2 AND status = 'active'`,
    [event.organisation_id, userId]
  );
  if (membership.rows.length) return null;
  const invitation = await client.query(
    `SELECT i.id, i.status, i.accepted_user_id, i.expires_at
     FROM event_participant_invitations i
     JOIN users u ON lower(u.email) = i.invited_email
     WHERE i.organisation_id = $1 AND i.event_id = $2 AND u.id = $3
       AND u.status = 'active' AND u.email_verified_at IS NOT NULL
     FOR UPDATE OF i`,
    [event.organisation_id, event.id, userId]
  );
  const row = invitation.rows[0];
  if (row && (row.status === 'accepted' && row.accepted_user_id === userId ||
    row.status === 'pending' && row.expires_at > new Date())) return row;
  throw new AuthorizationError('This private event requires a valid invitation.', 'PRIVATE_EVENT_INVITATION_REQUIRED');
}

/** Check every private event API route before its normal permission guards run. */
export async function assertPrivateEventRouteAccess(organisationId, eventId, userId) {
  return withSystemTransaction(async (client) => {
    const result = await client.query(
      `SELECT e.visibility,
         EXISTS (SELECT 1 FROM organisation_memberships m
           WHERE m.organisation_id = e.organisation_id AND m.user_id = $3 AND m.status = 'active') AS member,
         EXISTS (SELECT 1 FROM event_participant_invitations i
           JOIN users u ON lower(u.email) = i.invited_email
           WHERE i.organisation_id = e.organisation_id AND i.event_id = e.id
             AND u.id = $3 AND u.status = 'active' AND u.email_verified_at IS NOT NULL
             AND ((i.status = 'pending' AND i.expires_at > now())
               OR (i.status = 'accepted' AND i.accepted_user_id = $3)))
         OR EXISTS (SELECT 1 FROM event_team_invitations i
           JOIN users u ON lower(u.email) = lower(i.invited_email)
           WHERE i.organisation_id = e.organisation_id AND i.event_id = e.id
             AND u.id = $3 AND u.status = 'active' AND u.email_verified_at IS NOT NULL
             AND ((i.status = 'pending' AND i.expires_at > now())
               OR (i.status = 'accepted' AND i.invited_user_id = $3
                 AND EXISTS (SELECT 1 FROM event_team_members m
                   WHERE m.team_id = i.team_id AND m.user_id = $3)))) AS invited
       FROM events e WHERE e.organisation_id = $1 AND e.id = $2`,
      [organisationId, eventId, userId || null]
    );
    const event = result.rows[0];
    if (event?.visibility === 'private' && !event.member && !event.invited) {
      throw new AuthorizationError('This private event requires an invitation.', 'PRIVATE_EVENT_ACCESS_DENIED');
    }
  });
}

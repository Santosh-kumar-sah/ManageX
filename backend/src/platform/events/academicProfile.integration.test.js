import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../../app.js';
import { withSystemTransaction, withTenantTransaction } from '../database/transaction.js';
import { createSession, SESSION_COOKIE_NAME } from '../auth/sessionService.js';
import { hashPassword } from '../auth/passwords.js';

describe('academic registration requirements', () => {
  let ownerId, participantId, outsiderId, orgId, eventId, ownerCookie, participantCookie, outsiderCookie, csrfCookie, csrfToken;
  const runTag = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const outsiderEmail = `profile_outside_${runTag}@example.test`;

  before(async () => {
    const csrf = await request(app).get('/api/v1/auth/csrf');
    csrfCookie = csrf.headers['set-cookie'].find((cookie) => cookie.startsWith('managex_csrf=')).split(';')[0];
    csrfToken = csrfCookie.split('=')[1];
    const hash = await hashPassword('Password123!');
    const users = await withSystemTransaction(async (client) => (await client.query(
      `INSERT INTO users (full_name, email, password_hash, status, email_verified_at)
       VALUES ('Profile owner', $1, $4, 'active', now()),
              ('Profile participant', $2, $4, 'active', now()),
              ('Profile outsider', $3, $4, 'active', now()) RETURNING id`,
      [`profile_owner_${runTag}@example.test`, `profile_member_${runTag}@example.test`, outsiderEmail, hash]
    )).rows);
    [ownerId, participantId, outsiderId] = users.map((user) => user.id);
    ownerCookie = `${SESSION_COOKIE_NAME}=${(await createSession({ userId: ownerId })).rawToken}`;
    participantCookie = `${SESSION_COOKIE_NAME}=${(await createSession({ userId: participantId })).rawToken}`;
    outsiderCookie = `${SESSION_COOKIE_NAME}=${(await createSession({ userId: outsiderId })).rawToken}`;
    const organisation = await request(app).post('/api/v1/organisations')
      .set('Cookie', [ownerCookie, csrfCookie]).set('X-CSRF-Token', csrfToken)
      .send({ name: `Academic test ${runTag}` });
    assert.equal(organisation.status, 201);
    orgId = organisation.body.data.organisation.id;
    const entitlement = await request(app).patch(`/api/v1/organisations/${orgId}/modules/events`)
      .set('Cookie', [ownerCookie, csrfCookie]).set('X-CSRF-Token', csrfToken).send({ isEnabled: true });
    assert.equal(entitlement.status, 200);
    const startAt = new Date(Date.now() + 7 * 86400000).toISOString();
    const endAt = new Date(Date.now() + 8 * 86400000).toISOString();
    const event = await request(app).post(`/api/v1/organisations/${orgId}/events`)
      .set('Cookie', [ownerCookie, csrfCookie]).set('X-CSRF-Token', csrfToken)
      .send({ title: `Academic hackathon ${runTag}`, eventType: 'hackathon', visibility: 'public',
        startAt, endAt, timezone: 'UTC', teamSizeMax: 4, requiredAcademicFields: ['institution', 'course'] });
    assert.equal(event.status, 201);
    eventId = event.body.data.event.id;
    const publish = await request(app).patch(`/api/v1/organisations/${orgId}/events/${eventId}/status`)
      .set('Cookie', [ownerCookie, csrfCookie]).set('X-CSRF-Token', csrfToken).send({ status: 'published' });
    assert.equal(publish.status, 200);
  });

  it('requires participant-owned details and explicit confirmation, then freezes event choices', async () => {
    const path = `/api/v1/organisations/${orgId}/events/${eventId}/register`;
    const sendRegistration = (body) => request(app).post(path)
      .set('Cookie', [participantCookie, csrfCookie]).set('X-CSRF-Token', csrfToken).send(body);
    const missingDetails = await sendRegistration({});
    assert.equal(missingDetails.status, 422, JSON.stringify(missingDetails.body));
    assert.equal((await sendRegistration({ academicConfirmed: true })).status, 422);
    const profile = await request(app).put('/api/v1/auth/academic-profile')
      .set('Cookie', [participantCookie, csrfCookie]).set('X-CSRF-Token', csrfToken)
      .send({ institution: 'Example University', course: 'Computer Science', studyYear: '2' });
    assert.equal(profile.status, 200);
    assert.equal((await sendRegistration({ academicConfirmed: true })).status, 201);
    const snapshot = await withSystemTransaction(async (client) => (await client.query(
      'SELECT academic_snapshot FROM event_registrations WHERE event_id = $1 AND user_id = $2', [eventId, participantId]
    )).rows[0].academic_snapshot);
    assert.deepEqual(snapshot, { institution: 'Example University', course: 'Computer Science' });
    const edit = await request(app).patch(`/api/v1/organisations/${orgId}/events/${eventId}`)
      .set('Cookie', [ownerCookie, csrfCookie]).set('X-CSRF-Token', csrfToken)
      .send({ requiredAcademicFields: ['institution'] });
    assert.equal(edit.status, 409);
  });

  it('keeps profiles private by RLS and rejects unauthenticated access', async () => {
    assert.equal((await request(app).get('/api/v1/auth/academic-profile')).status, 401);
    const visible = await withTenantTransaction({ userId: outsiderId }, async (client) => client.query(
      'SELECT user_id FROM participant_profiles WHERE user_id = $1', [participantId]
    ));
    assert.equal(visible.rows.length, 0);
    const own = await request(app).get('/api/v1/auth/academic-profile').set('Cookie', participantCookie);
    assert.equal(own.status, 200);
    assert.equal(own.body.data.profile.institution, 'Example University');
    const outsider = await request(app).get('/api/v1/auth/academic-profile').set('Cookie', outsiderCookie);
    assert.equal(outsider.status, 200);
    assert.equal(outsider.body.data.profile.institution, '');
  });

  it('does not let an unregistered team invitee bypass required academic details', async () => {
    const base = `/api/v1/organisations/${orgId}/events/${eventId}`;
    const team = await request(app).post(`${base}/teams`)
      .set('Cookie', [participantCookie, csrfCookie]).set('X-CSRF-Token', csrfToken)
      .send({ name: `Academic team ${runTag}` });
    assert.equal(team.status, 201);
    const invite = await request(app).post(`${base}/teams/${team.body.data.team.id}/invites`)
      .set('Cookie', [participantCookie, csrfCookie]).set('X-CSRF-Token', csrfToken)
      .send({ email: outsiderEmail });
    assert.equal(invite.status, 201);
    const token = invite.body.data.invitation.token;
    const accept = (academicConfirmed) => request(app).post(`${base}/team-invites/${token}/accept`)
      .set('Cookie', [outsiderCookie, csrfCookie]).set('X-CSRF-Token', csrfToken)
      .send({ academicConfirmed });
    assert.equal((await accept(false)).status, 422);
    assert.equal((await accept(true)).status, 422);
    const profile = await request(app).put('/api/v1/auth/academic-profile')
      .set('Cookie', [outsiderCookie, csrfCookie]).set('X-CSRF-Token', csrfToken)
      .send({ institution: 'Another College', course: 'Design', studyYear: '3' });
    assert.equal(profile.status, 200);
    assert.equal((await accept(true)).status, 200);
    const snapshot = await withSystemTransaction(async (client) => (await client.query(
      'SELECT academic_snapshot FROM event_registrations WHERE event_id = $1 AND user_id = $2', [eventId, outsiderId]
    )).rows[0].academic_snapshot);
    assert.deepEqual(snapshot, { institution: 'Another College', course: 'Design' });
  });
});

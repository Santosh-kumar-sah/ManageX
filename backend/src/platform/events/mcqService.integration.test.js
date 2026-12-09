import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { app } from '../../app.js';
import { createSession, SESSION_COOKIE_NAME } from '../auth/sessionService.js';
import { closePool } from '../database/pool.js';
import { withSystemTransaction, withTenantTransaction } from '../database/transaction.js';
import { createEventRound, updateEventRound } from './roundService.js';
import { advanceRound } from './advancementService.js';
import { createOrUpdateRoundSubmission, getMyRoundSubmission, listRoundSubmissions } from './submissionService.js';
import {
  advanceMcqRound,
  correctMcqAnswer,
  getMyMcq,
  listMcqQuestions,
  listMcqResults,
  releaseMcqResults,
  replaceMcqQuestions,
  saveMcqAnswers,
  startMcqAttempt,
} from './mcqService.js';

const isolatedDatabase = process.env.NODE_ENV === 'test' &&
  /\/managex_test(?:\?|$)/.test(process.env.DATABASE_URL || '');

describe('MCQ round integration with restricted runtime role', { skip: !isolatedDatabase }, () => {
  const suffix = randomUUID().slice(0, 8);
  let organisationId;
  let otherOrganisationId;
  let eventId;
  let teamId;
  let participantId;
  let unregisteredId;
  let ownerId;
  let roundId;
  let questionId;
  let ownerCookie;
  let participantCookie;
  let outsiderCookie;
  let csrfCookie;
  let csrfToken;

  before(async () => {
    await withSystemTransaction(async (client) => {
      const database = await client.query('SELECT current_database() AS name');
      if (database.rows[0].name !== 'managex_test') throw new Error('MCQ integration requires managex_test.');
      const runtimeRole = await client.query(
        'SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user'
      );
      assert.equal(runtimeRole.rows[0].rolsuper, false);
      assert.equal(runtimeRole.rows[0].rolbypassrls, false);
      const tableSecurity = await client.query(
        `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
         WHERE relname IN ('event_mcq_questions', 'event_mcq_attempts')`
      );
      assert.equal(tableSecurity.rowCount, 2);
      assert.ok(tableSecurity.rows.every((row) => row.relrowsecurity && row.relforcerowsecurity));
      const users = await client.query(
        `INSERT INTO users (email, full_name, password_hash, status, email_verified_at)
         VALUES ($1, 'MCQ owner', 'unused', 'active', now()),
                ($2, 'MCQ participant', 'unused', 'active', now()),
                ($3, 'MCQ outsider', 'unused', 'active', now()) RETURNING id`,
        [`mcq-owner-${suffix}@managex.test`, `mcq-participant-${suffix}@managex.test`,
          `mcq-outsider-${suffix}@managex.test`]
      );
      [ownerId, participantId, unregisteredId] = users.rows.map((row) => row.id);
      const organisations = await client.query(
        'INSERT INTO organisations (name, slug) VALUES ($1, $2), ($3, $4) RETURNING id',
        [`MCQ org ${suffix}`, `mcq-org-${suffix}`, `Other org ${suffix}`, `mcq-other-${suffix}`]
      );
      [organisationId, otherOrganisationId] = organisations.rows.map((row) => row.id);
      const membership = await client.query(
        `INSERT INTO organisation_memberships (organisation_id, user_id, status)
         VALUES ($1, $2, 'active') RETURNING id`, [organisationId, ownerId]
      );
      const role = await client.query(
        "SELECT id FROM roles WHERE slug = 'organisation_owner' AND organisation_id IS NULL"
      );
      await client.query(
        'INSERT INTO membership_roles (organisation_id, membership_id, role_id) VALUES ($1, $2, $3)',
        [organisationId, membership.rows[0].id, role.rows[0].id]
      );
      await client.query(
        `INSERT INTO organisation_module_entitlements (organisation_id, module_id, is_enabled)
         SELECT $1, id, true FROM modules`, [organisationId]
      );
    });
    const ownerSession = await createSession({ userId: ownerId });
    const participantSession = await createSession({ userId: participantId });
    const outsiderSession = await createSession({ userId: unregisteredId });
    ownerCookie = `${SESSION_COOKIE_NAME}=${ownerSession.rawToken}`;
    participantCookie = `${SESSION_COOKIE_NAME}=${participantSession.rawToken}`;
    outsiderCookie = `${SESSION_COOKIE_NAME}=${outsiderSession.rawToken}`;
    const csrfResponse = await request(app).get('/api/v1/auth/csrf');
    csrfCookie = csrfResponse.headers['set-cookie']?.find((cookie) => cookie.startsWith('managex_csrf='))?.split(';')[0];
    csrfToken = csrfCookie?.replace('managex_csrf=', '');
    assert.ok(csrfCookie && csrfToken);
    await withTenantTransaction({ organisationId, userId: ownerId }, async (client) => {
      const startAt = new Date(Date.now() + 24 * 60 * 60_000);
      const endAt = new Date(Date.now() + 48 * 60 * 60_000);
      const event = await client.query(
        `INSERT INTO events (organisation_id, title, slug, event_type, status, visibility,
          start_at, end_at, timezone, created_by_id)
         VALUES ($1, 'Local MCQ test', $2, 'hackathon', 'published', 'public', $3, $4, 'UTC', $5)
         RETURNING id`,
        [organisationId, `mcq-event-${suffix}`, startAt, endAt, ownerId]
      );
      eventId = event.rows[0].id;
      await client.query(
        `INSERT INTO event_registrations (organisation_id, event_id, user_id)
         VALUES ($1, $2, $3)`, [organisationId, eventId, participantId]
      );
      const team = await client.query(
        `INSERT INTO event_teams (organisation_id, event_id, name, slug, created_by_id)
         VALUES ($1, $2, 'MCQ team', $3, $4) RETURNING id`,
        [organisationId, eventId, `mcq-team-${suffix}`, participantId]
      );
      teamId = team.rows[0].id;
      await client.query(
        `INSERT INTO event_team_members (organisation_id, event_id, team_id, user_id, is_owner)
         VALUES ($1, $2, $3, $4, true)`, [organisationId, eventId, teamId, participantId]
      );
    });
    const round = await createEventRound(organisationId, eventId, {
      name: 'MCQ screening', format: 'mcq', participationMode: 'individual',
      teamScoreRule: 'best', mcqDurationMinutes: 5, mcqAttemptLimit: 1,
      submissionOpensAt: new Date(Date.now() - 10 * 60_000).toISOString(),
      submissionClosesAt: new Date(Date.now() + 60 * 60_000).toISOString(),
    }, ownerId);
    roundId = round.id;
    const questions = await replaceMcqQuestions(organisationId, eventId, roundId, [
      { prompt: 'Which answer is correct?', options: ['First', 'Second'], correctIndex: 1, points: 5 },
    ], ownerId);
    questionId = questions[0].id;
  });

  after(async () => { await closePool(); });

  it('enforces tenant, registration and question-key boundaries', async () => {
    await assert.rejects(listMcqQuestions(otherOrganisationId, eventId, roundId));
    await assert.rejects(getMyMcq(organisationId, eventId, roundId, unregisteredId));
    const hidden = await withTenantTransaction({ organisationId: otherOrganisationId }, (client) =>
      client.query('SELECT id FROM event_mcq_questions WHERE id = $1', [questionId]));
    assert.equal(hidden.rowCount, 0);
    await updateEventRound(organisationId, eventId, roundId, { status: 'open' }, ownerId);
    const beforeStart = await getMyMcq(organisationId, eventId, roundId, participantId);
    assert.equal(beforeStart.questions.length, 0);
    const base = `/api/v1/organisations/${organisationId}/events/${eventId}/rounds/${roundId}`;
    const ownerQuestions = await request(app).get(`${base}/mcq/questions`).set('Cookie', ownerCookie);
    assert.equal(ownerQuestions.status, 200);
    assert.equal(ownerQuestions.body.data.questions[0].correct_index, 1);
    const participantQuestions = await request(app).get(`${base}/mcq/questions`).set('Cookie', participantCookie);
    assert.equal(participantQuestions.status, 403);
    const outsiderQuestions = await request(app).get(`${base}/mcq/questions`).set('Cookie', outsiderCookie);
    assert.equal(outsiderQuestions.status, 403);
    const anonymousQuestions = await request(app).get(`${base}/mcq/questions`);
    assert.equal(anonymousQuestions.status, 401);
    const participantTest = await request(app).get(`${base}/mcq/my-test`).set('Cookie', participantCookie);
    assert.equal(participantTest.status, 200);
    assert.equal(participantTest.body.data.questions.length, 0);
    const outsiderTest = await request(app).get(`${base}/mcq/my-test`).set('Cookie', outsiderCookie);
    assert.equal(outsiderTest.status, 403);
  });

  it('starts, grades, corrects, releases and advances an MCQ attempt', async () => {
    const started = await startMcqAttempt(organisationId, eventId, roundId, participantId);
    assert.equal(started.questions.length, 1);
    assert.equal(Object.hasOwn(started.questions[0], 'correct_index'), false);
    await assert.rejects(replaceMcqQuestions(organisationId, eventId, roundId, [{
      prompt: 'Changed question', options: ['A', 'B'], correctIndex: 0, points: 5,
    }], ownerId));
    const submitted = await saveMcqAnswers(organisationId, eventId, roundId,
      started.attempt.id, participantId, { [questionId]: 0 }, true);
    assert.equal(submitted.score, null);
    await updateEventRound(organisationId, eventId, roundId, { status: 'completed' }, ownerId);
    const correctionPath = `/api/v1/organisations/${organisationId}/events/${eventId}/rounds/${roundId}/mcq/questions/${questionId}/answer`;
    const deniedCorrection = await request(app).patch(correctionPath)
      .set('Cookie', [participantCookie, csrfCookie]).set('x-csrf-token', csrfToken)
      .send({ correctIndex: 0 });
    assert.equal(deniedCorrection.status, 403);
    const correction = await request(app).patch(correctionPath)
      .set('Cookie', [ownerCookie, csrfCookie]).set('x-csrf-token', csrfToken)
      .send({ correctIndex: 0 });
    assert.equal(correction.status, 200);
    assert.equal(correction.body.data.updatedAttempts, 1);
    const privateResults = await listMcqResults(organisationId, eventId, roundId, ownerId);
    assert.equal(privateResults.attempts[0].score, 5);
    const resultsPath = `/api/v1/organisations/${organisationId}/events/${eventId}/rounds/${roundId}/mcq/results`;
    assert.equal((await request(app).get(resultsPath).set('Cookie', ownerCookie)).status, 200);
    assert.equal((await request(app).get(resultsPath).set('Cookie', participantCookie)).status, 403);
    await releaseMcqResults(organisationId, eventId, roundId, ownerId, true);
    const visible = await getMyMcq(organisationId, eventId, roundId, participantId);
    assert.equal(visible.attempt.score, 5);
    assert.equal(visible.questions.length, 0);
    await assert.rejects(correctMcqAnswer(organisationId, eventId, roundId, questionId, 1, ownerId));
    const advancement = await advanceMcqRound(organisationId, eventId, roundId, ownerId,
      [{ teamId, status: 'qualified' }]);
    assert.equal(advancement.teams, 1);
  });

  it('keeps a team attempt with its starting representative', async () => {
    await withTenantTransaction({ organisationId, userId: ownerId }, async (client) => {
      await client.query(
        'INSERT INTO event_registrations (organisation_id, event_id, user_id) VALUES ($1, $2, $3)',
        [organisationId, eventId, unregisteredId]
      );
      await client.query(
        'INSERT INTO event_team_members (organisation_id, event_id, team_id, user_id) VALUES ($1, $2, $3, $4)',
        [organisationId, eventId, teamId, unregisteredId]
      );
    });
    const round = await createEventRound(organisationId, eventId, {
      name: 'Team screening', format: 'mcq', participationMode: 'team',
      advancementRule: 'top_n', advancementTopN: 1,
      mcqDurationMinutes: 5, mcqAttemptLimit: 1,
      submissionOpensAt: new Date(Date.now() - 10 * 60_000).toISOString(),
      submissionClosesAt: new Date(Date.now() + 60 * 60_000).toISOString(),
    }, ownerId);
    const questions = await replaceMcqQuestions(organisationId, eventId, round.id, [
      { prompt: 'Team question?', options: ['Yes', 'No'], correctIndex: 0, points: 1 },
    ], ownerId);
    await updateEventRound(organisationId, eventId, round.id, { status: 'open' }, ownerId);
    const starts = await Promise.allSettled([
      startMcqAttempt(organisationId, eventId, round.id, participantId),
      startMcqAttempt(organisationId, eventId, round.id, unregisteredId),
    ]);
    assert.equal(starts.filter((result) => result.status === 'fulfilled').length, 1);
    const startingUser = starts[0].status === 'fulfilled' ? participantId : unregisteredId;
    const teammateUser = startingUser === participantId ? unregisteredId : participantId;
    const started = starts.find((result) => result.status === 'fulfilled').value;
    await saveMcqAnswers(organisationId, eventId, round.id, started.attempt.id,
      startingUser, { [questions[0].id]: 0 });
    const teammate = await getMyMcq(organisationId, eventId, round.id, teammateUser);
    assert.deepEqual(teammate.attempt.answers, {});
    assert.equal(teammate.questions.length, 0);
    assert.equal(teammate.canStart, false);
    await assert.rejects(startMcqAttempt(organisationId, eventId, round.id, teammateUser));
    await assert.rejects(saveMcqAnswers(organisationId, eventId, round.id, started.attempt.id,
      teammateUser, { [questions[0].id]: 1 }, true));
    await withTenantTransaction({ organisationId, userId: ownerId }, (client) =>
      client.query('UPDATE event_mcq_attempts SET expires_at = now() - interval \'1 second\' WHERE id = $1',
        [started.attempt.id]));
    const expired = await getMyMcq(organisationId, eventId, round.id, startingUser);
    assert.ok(expired.attempt.submittedAt);
    assert.equal(expired.attempt.score, null);
    await updateEventRound(organisationId, eventId, round.id, { status: 'completed' }, ownerId);
    await releaseMcqResults(organisationId, eventId, round.id, ownerId, true);
    const advanced = await advanceMcqRound(organisationId, eventId, round.id, ownerId);
    assert.equal(advanced.teams, 1);
  });

  it('uses format-specific idea, project and presentation submission flows', async () => {
    const idea = await createEventRound(organisationId, eventId, {
      name: 'Ideas', format: 'idea', participationMode: 'team',
      responseFields: [{ key: 'problem', label: 'Problem to solve', type: 'text', required: true },
        { key: 'reference', label: 'Reference link', type: 'url', required: false }],
    }, ownerId);
    await updateEventRound(organisationId, eventId, idea.id, { status: 'open' }, ownerId);
    await assert.rejects(createOrUpdateRoundSubmission(organisationId, eventId, idea.id,
      participantId, { title: 'Idea one', customFields: {} }));
    const ideaResponse = await createOrUpdateRoundSubmission(organisationId, eventId, idea.id,
      participantId, { title: 'Idea one', customFields: { problem: 'A clear problem',
        reference: 'https://example.org/reference' } });
    assert.equal(ideaResponse.customFields.problem, 'A clear problem');
    const storedIdea = await getMyRoundSubmission(organisationId, eventId, idea.id, participantId);
    assert.equal(storedIdea.id, ideaResponse.id);
    await assert.rejects(createOrUpdateRoundSubmission(organisationId, eventId, idea.id,
      unregisteredId, { title: 'Changed by teammate', customFields: { problem: 'Changed' } }));
    const ideas = await listRoundSubmissions(organisationId, eventId, idea.id);
    assert.equal(ideas.submissions.length, 1);
    assert.equal(ideas.submissions[0].customFields.problem, 'A clear problem');
    await advanceRound(organisationId, eventId, idea.id,
      { rule: 'manual', manualAdvancements: [{ teamId, status: 'qualified' }] }, ownerId);

    const project = await createEventRound(organisationId, eventId, {
      name: 'Project work', format: 'project', participationMode: 'team',
    }, ownerId);
    await updateEventRound(organisationId, eventId, project.id, { status: 'open' }, ownerId);
    const projectResponse = await createOrUpdateRoundSubmission(organisationId, eventId, project.id,
      participantId, { title: 'Project one', repositoryUrl: 'https://example.org/project' });
    assert.equal(projectResponse.repositoryUrl, 'https://example.org/project');
    await advanceRound(organisationId, eventId, project.id,
      { rule: 'manual', manualAdvancements: [{ teamId, status: 'qualified' }] }, ownerId);

    const presentation = await createEventRound(organisationId, eventId, {
      name: 'Presentation', format: 'presentation', participationMode: 'team',
    }, ownerId);
    await updateEventRound(organisationId, eventId, presentation.id, { status: 'open' }, ownerId);
    const presentationResponse = await createOrUpdateRoundSubmission(organisationId, eventId,
      presentation.id, participantId, { title: 'Final presentation', demoUrl: 'https://example.org/demo' });
    assert.equal(presentationResponse.demoUrl, 'https://example.org/demo');
  });

  it('limits private rounds to members and invited verified external participants', async () => {
    let privateEventId;
    let participantMembershipId;
    await withSystemTransaction(async (client) => {
      const membership = await client.query(
        `INSERT INTO organisation_memberships (organisation_id, user_id, status)
         VALUES ($1, $2, 'active') RETURNING id`, [organisationId, participantId]
      );
      participantMembershipId = membership.rows[0].id;
    });
    await withTenantTransaction({ organisationId, userId: ownerId }, async (client) => {
      const event = await client.query(
        `INSERT INTO events (organisation_id, title, slug, event_type, status, visibility,
           start_at, end_at, timezone, participant_instructions, created_by_id)
         VALUES ($1, 'Private MCQ test', $2, 'hackathon', 'published', 'private',
           now() + interval '1 day', now() + interval '2 days', 'UTC', 'Private instructions', $3)
         RETURNING id`, [organisationId, `private-mcq-${suffix}`, ownerId]
      );
      privateEventId = event.rows[0].id;
      await client.query(
        `INSERT INTO event_registrations (organisation_id, event_id, user_id)
         VALUES ($1, $2, $3), ($1, $2, $4)`,
        [organisationId, privateEventId, participantId, unregisteredId]
      );
      const teams = await client.query(
        `INSERT INTO event_teams (organisation_id, event_id, name, slug, created_by_id)
         VALUES ($1, $2, 'Private member team', $3, $4),
                ($1, $2, 'Private outsider team', $5, $6)
         RETURNING id`,
        [organisationId, privateEventId, `private-member-${suffix}`, participantId,
          `private-outsider-${suffix}`, unregisteredId]
      );
      await client.query(
        `INSERT INTO event_team_members (organisation_id, event_id, team_id, user_id, is_owner)
         VALUES ($1, $2, $3, $4, true), ($1, $2, $5, $6, true)`,
        [organisationId, privateEventId, teams.rows[0].id, participantId,
          teams.rows[1].id, unregisteredId]
      );
    });
    const privateRound = await createEventRound(organisationId, privateEventId, {
      name: 'Private screening', format: 'mcq', participationMode: 'individual',
      mcqDurationMinutes: 5, mcqAttemptLimit: 1,
    }, ownerId);
    const publicPath = `/api/v1/events/${privateEventId}`;
    const participantPath = `${publicPath}/participant`;
    assert.equal((await request(app).get(publicPath)).status, 404);
    assert.equal((await request(app).get(`${publicPath}/rounds`)).status, 404);
    assert.equal((await request(app).get(participantPath)).status, 401);
    const memberPreview = await request(app).get(participantPath).set('Cookie', ownerCookie);
    assert.equal(memberPreview.status, 200);
    assert.equal(memberPreview.body.data.rounds.length, 0);
    assert.equal((await request(app).get(participantPath).set('Cookie', outsiderCookie)).status, 404);
    const allowed = await request(app).get(participantPath).set('Cookie', participantCookie);
    assert.equal(allowed.status, 200);
    assert.equal(allowed.body.data.event.id, privateEventId);
    assert.equal(allowed.body.data.event.participantInstructions, 'Private instructions');
    assert.equal(allowed.body.data.rounds[0].id, privateRound.id);
    assert.equal(Object.hasOwn(allowed.body.data.event, 'createdById'), false);
    const roundPath = `/api/v1/organisations/${organisationId}/events/${privateEventId}/rounds/${privateRound.id}`;
    assert.equal((await request(app).get(`${roundPath}/mcq/my-test`)
      .set('Cookie', outsiderCookie)).status, 403);
    assert.equal((await request(app).get(`${roundPath}/my-submission`)
      .set('Cookie', outsiderCookie)).status, 403);
    assert.equal((await request(app).get(`${roundPath}/mcq/my-test`)
      .set('Cookie', participantCookie)).status, 200);

    const invitationsPath = `/api/v1/organisations/${organisationId}/events/${privateEventId}/participant-invitations`;
    const existingInvite = await request(app).post(invitationsPath)
      .set('Cookie', [ownerCookie, csrfCookie]).set('x-csrf-token', csrfToken)
      .send({ email: `mcq-outsider-${suffix}@managex.test` });
    assert.equal(existingInvite.status, 201);
    assert.equal(existingInvite.body.data.invitation.status, 'accepted');
    assert.equal((await request(app).get(participantPath).set('Cookie', outsiderCookie)).status, 200);
    assert.equal((await request(app).get(`${roundPath}/mcq/my-test`)
      .set('Cookie', outsiderCookie)).status, 200);
    const revokedExisting = await request(app).post(
      `${invitationsPath}/${existingInvite.body.data.invitation.id}/revoke`)
      .set('Cookie', [ownerCookie, csrfCookie]).set('x-csrf-token', csrfToken);
    assert.equal(revokedExisting.status, 200);
    assert.equal((await request(app).get(participantPath).set('Cookie', outsiderCookie)).status, 404);
    assert.equal((await request(app).get(`${roundPath}/mcq/my-test`)
      .set('Cookie', outsiderCookie)).status, 403);
    const revokedDashboard = await request(app).get('/api/v1/events/participant/dashboard')
      .set('Cookie', outsiderCookie);
    assert.equal(revokedDashboard.status, 200);
    assert.equal(JSON.stringify(revokedDashboard.body.data).includes(privateEventId), false);

    const invitedUser = await withSystemTransaction(async (client) => {
      const result = await client.query(
        `INSERT INTO users (email, full_name, password_hash, status, email_verified_at)
         VALUES ($1, 'Private invitee', 'unused', 'active', now()) RETURNING id`,
        [`private-invitee-${suffix}@managex.test`]
      );
      return result.rows[0].id;
    });
    const invitedSession = await createSession({ userId: invitedUser });
    const invitedCookie = `${SESSION_COOKIE_NAME}=${invitedSession.rawToken}`;
    assert.equal((await request(app).get(participantPath).set('Cookie', invitedCookie)).status, 404);
    const invite = await request(app).post(invitationsPath)
      .set('Cookie', [ownerCookie, csrfCookie]).set('x-csrf-token', csrfToken)
      .send({ email: `private-invitee-${suffix}@managex.test` });
    assert.equal(invite.status, 201);
    assert.equal(invite.body.data.invitation.status, 'pending');
    const foreignInvitationRows = await withTenantTransaction(
      { organisationId: otherOrganisationId, userId: unregisteredId },
      (client) => client.query('SELECT id FROM event_participant_invitations WHERE id = $1',
        [invite.body.data.invitation.id])
    );
    assert.equal(foreignInvitationRows.rowCount, 0);
    const invitedPreview = await request(app).get(participantPath).set('Cookie', invitedCookie);
    assert.equal(invitedPreview.status, 200);
    assert.equal(invitedPreview.body.data.rounds.length, 0);
    assert.equal(invitedPreview.body.data.event.participantInstructions, null);
    const register = await request(app)
      .post(`/api/v1/organisations/${organisationId}/events/${privateEventId}/register`)
      .set('Cookie', [invitedCookie, csrfCookie]).set('x-csrf-token', csrfToken)
      .send({});
    assert.equal(register.status, 201);
    const createPrivateTeam = await request(app)
      .post(`/api/v1/organisations/${organisationId}/events/${privateEventId}/teams`)
      .set('Cookie', [invitedCookie, csrfCookie]).set('x-csrf-token', csrfToken)
      .send({ name: `Invited team ${suffix}` });
    assert.equal(createPrivateTeam.status, 201);
    assert.equal(createPrivateTeam.body.data.team.createdById, invitedUser);
    const registeredPreview = await request(app).get(participantPath).set('Cookie', invitedCookie);
    assert.equal(registeredPreview.status, 200);
    assert.equal(registeredPreview.body.data.rounds[0].id, privateRound.id);
    assert.equal(registeredPreview.body.data.event.participantInstructions, 'Private instructions');
    const privateSchedulePath = `/api/v1/events/${privateEventId}/rounds/${privateRound.id}/evaluation/my-session`;
    const schedule = await request(app).get(privateSchedulePath).set('Cookie', invitedCookie);
    assert.equal(schedule.status, 200);
    assert.equal(schedule.body.data.session, null);
    const invitedList = await request(app).get(invitationsPath).set('Cookie', ownerCookie);
    assert.equal(invitedList.status, 200);
    assert.equal(invitedList.body.data.invitations.length, 2);
    assert.equal((await request(app).get(invitationsPath).set('Cookie', invitedCookie)).status, 403);

    await withTenantTransaction({ organisationId, userId: ownerId }, (client) =>
      client.query("UPDATE organisation_memberships SET status = 'suspended' WHERE id = $1",
        [participantMembershipId]));
    assert.equal((await request(app).get(participantPath).set('Cookie', participantCookie)).status, 404);
    await withTenantTransaction({ organisationId, userId: ownerId }, (client) =>
      client.query("UPDATE organisation_memberships SET status = 'active' WHERE id = $1",
        [participantMembershipId]));
    await withTenantTransaction({ organisationId, userId: ownerId }, (client) =>
      client.query("UPDATE event_registrations SET status = 'withdrawn' WHERE event_id = $1 AND user_id = $2",
        [privateEventId, participantId]));
    const withdrawnPreview = await request(app).get(participantPath).set('Cookie', participantCookie);
    assert.equal(withdrawnPreview.status, 200);
    assert.equal(withdrawnPreview.body.data.rounds.length, 0);
    await withTenantTransaction({ organisationId, userId: ownerId }, (client) =>
      client.query("UPDATE event_registrations SET status = 'registered' WHERE event_id = $1 AND user_id = $2",
        [privateEventId, participantId]));
    await withTenantTransaction({ organisationId, userId: ownerId }, (client) =>
      client.query("UPDATE events SET status = 'draft' WHERE id = $1", [privateEventId]));
    assert.equal((await request(app).get(participantPath).set('Cookie', participantCookie)).status, 404);
    await withTenantTransaction({ organisationId, userId: ownerId }, (client) =>
      client.query("UPDATE events SET status = 'published' WHERE id = $1", [privateEventId]));
    await withTenantTransaction({ organisationId, userId: ownerId }, (client) =>
      client.query(
        `UPDATE organisation_module_entitlements SET is_enabled = false
         WHERE organisation_id = $1 AND module_id = (SELECT id FROM modules WHERE slug = 'events')`,
        [organisationId]
      ));
    assert.equal((await request(app).get(participantPath).set('Cookie', participantCookie)).status, 404);
    await withTenantTransaction({ organisationId, userId: ownerId }, (client) =>
      client.query(
        `UPDATE organisation_module_entitlements SET is_enabled = true
         WHERE organisation_id = $1 AND module_id = (SELECT id FROM modules WHERE slug = 'events')`,
        [organisationId]
      ));
  });
});

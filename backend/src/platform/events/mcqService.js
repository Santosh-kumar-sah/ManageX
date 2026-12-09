import { withTenantTransaction } from '../database/transaction.js';
import { AuthorizationError, ConflictError, NotFoundError, ValidationError } from '../common/errors.js';
import { recordAuditEvent } from '../audit/auditService.js';
import { assertPrivateEventAccess } from './participantAccess.js';

export function questionForParticipant(row) {
  return { id: row.id, position: row.position, prompt: row.prompt, options: row.options, points: row.points };
}

function attemptForParticipant(row, released) {
  if (!row) return null;
  return {
    id: row.id,
    attemptNumber: row.attempt_number,
    answers: row.answers,
    startedAt: row.started_at.toISOString(),
    expiresAt: row.expires_at.toISOString(),
    submittedAt: row.submitted_at?.toISOString() || null,
    score: released && row.submitted_at ? Number(row.score) : null,
    maxScore: released && row.submitted_at ? Number(row.max_score) : null,
  };
}

async function getRound(client, organisationId, eventId, roundId, lock = false) {
  const result = await client.query(
    `SELECT r.*, e.status AS event_status, e.visibility AS event_visibility,
            e.submission_closes_at AS event_closes_at
       FROM event_rounds r JOIN events e ON e.id = r.event_id AND e.organisation_id = r.organisation_id
      WHERE r.id = $1 AND r.event_id = $2 AND r.organisation_id = $3 ${lock ? 'FOR UPDATE OF r' : ''}`,
    [roundId, eventId, organisationId]
  );
  if (!result.rows.length) throw new NotFoundError('Round not found.', 'ROUND_NOT_FOUND');
  return result.rows[0];
}

async function getParticipant(client, eventId, round, userId) {
  await assertPrivateEventAccess(client, round.organisation_id, eventId, round.event_visibility, userId);
  const registration = await client.query(
    'SELECT id FROM event_registrations WHERE event_id = $1 AND user_id = $2 AND status = \'registered\'',
    [eventId, userId]
  );
  if (!registration.rows.length) throw new AuthorizationError('Register for this hackathon first.', 'REGISTRATION_REQUIRED');
  const membership = await client.query(
    'SELECT team_id FROM event_team_members WHERE event_id = $1 AND user_id = $2',
    [eventId, userId]
  );
  if (!membership.rows.length) throw new AuthorizationError('Join a hackathon team first.', 'TEAM_MEMBERSHIP_REQUIRED');
  const teamId = membership.rows[0].team_id;
  if (round.round_number > 1) {
    const previous = await client.query(
      `SELECT a.status FROM event_rounds p
         LEFT JOIN event_round_advancements a ON a.round_id = p.id AND a.team_id = $3
        WHERE p.event_id = $1 AND p.round_number = $2`,
      [eventId, round.round_number - 1, teamId]
    );
    if (!previous.rows.length || previous.rows[0].status !== 'qualified') {
      throw new AuthorizationError('Your team has not qualified for this round.', 'ROUND_NOT_ELIGIBLE');
    }
  }
  return teamId;
}

function assertOpen(round, now = new Date()) {
  if (round.format !== 'mcq') throw new ValidationError('This round is not an MCQ test.');
  if (round.results_published_at) throw new ConflictError('Test results have already been released.', 'TEST_RESULTS_RELEASED');
  if (!['published', 'in_progress'].includes(round.event_status) || round.status !== 'open') {
    throw new ConflictError('This test is not open.', 'TEST_NOT_OPEN');
  }
  if (round.submission_opens_at && now < round.submission_opens_at) {
    throw new ConflictError('The test window has not opened.', 'TEST_NOT_OPEN');
  }
  if (round.submission_closes_at && now >= round.submission_closes_at) {
    throw new ConflictError('The test window has closed.', 'TEST_CLOSED');
  }
}

async function readQuestions(client, roundId) {
  const result = await client.query(
    `SELECT id, position, prompt, options, correct_index, points
       FROM event_mcq_questions WHERE round_id = $1 ORDER BY position`, [roundId]
  );
  return result.rows;
}

export function gradeMcqAnswers(questions, answers) {
  const maxScore = questions.reduce((sum, question) => sum + question.points, 0);
  const score = questions.reduce((sum, question) =>
    sum + (answers[question.id] === question.correct_index ? question.points : 0), 0);
  return { score, maxScore };
}

async function finishAttempt(client, attempt, questions) {
  const { score, maxScore } = gradeMcqAnswers(questions, attempt.answers);
  const result = await client.query(
    `UPDATE event_mcq_attempts SET submitted_at = now(), score = $2, max_score = $3
      WHERE id = $1 AND submitted_at IS NULL RETURNING *`,
    [attempt.id, score, maxScore]
  );
  return result.rows[0] || attempt;
}

export async function listMcqQuestions(organisationId, eventId, roundId) {
  return withTenantTransaction({ organisationId }, async (client) => {
    const round = await getRound(client, organisationId, eventId, roundId);
    if (round.format !== 'mcq') throw new ValidationError('This round is not an MCQ test.');
    return readQuestions(client, roundId);
  });
}

export async function replaceMcqQuestions(organisationId, eventId, roundId, questions, actorUserId) {
  return withTenantTransaction({ organisationId, userId: actorUserId }, async (client) => {
    const round = await getRound(client, organisationId, eventId, roundId, true);
    if (round.format !== 'mcq') throw new ValidationError('This round is not an MCQ test.');
    if (round.status !== 'pending') throw new ConflictError('Questions are locked after the test opens.', 'QUESTIONS_LOCKED');
    const existing = await client.query('SELECT id FROM event_mcq_attempts WHERE round_id = $1 LIMIT 1', [roundId]);
    if (existing.rows.length) throw new ConflictError('Questions are locked after attempts begin.', 'QUESTIONS_LOCKED');
    const normalized = new Set(questions.map((question) => question.prompt.trim().toLowerCase()));
    if (normalized.size !== questions.length) throw new ValidationError('Duplicate question text found.');
    await client.query('DELETE FROM event_mcq_questions WHERE round_id = $1', [roundId]);
    for (const [index, question] of questions.entries()) {
      await client.query(
        `INSERT INTO event_mcq_questions
          (organisation_id, event_id, round_id, position, prompt, options, correct_index, points)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)`,
        [organisationId, eventId, roundId, index + 1, question.prompt.trim(),
          JSON.stringify(question.options.map((option) => option.trim())), question.correctIndex, question.points]
      );
    }
    await recordAuditEvent({ organisationId, actorId: actorUserId, action: 'event.mcq.questions_replaced',
      entityType: 'event_round', entityId: roundId, metadata: { eventId, questionCount: questions.length }, client });
    return readQuestions(client, roundId);
  });
}

export async function correctMcqAnswer(organisationId, eventId, roundId, questionId, correctIndex, actorUserId) {
  return withTenantTransaction({ organisationId, userId: actorUserId }, async (client) => {
    const round = await getRound(client, organisationId, eventId, roundId, true);
    if (round.format !== 'mcq') throw new ValidationError('This round is not an MCQ test.');
    if (round.status !== 'completed') {
      throw new ConflictError('Complete the test before correcting its answer key.', 'TEST_NOT_FINISHED');
    }
    const published = await client.query(
      `SELECT id FROM audit_logs WHERE organisation_id = $1 AND entity_type = 'event_round'
        AND entity_id = $2 AND action = 'event.mcq.results_published' LIMIT 1`,
      [organisationId, roundId]
    );
    if (round.results_published_at || published.rows.length) {
      throw new ConflictError('The answer key cannot change after results have been released.', 'RESULTS_ALREADY_RELEASED');
    }
    const advanced = await client.query('SELECT id FROM event_round_advancements WHERE round_id = $1 LIMIT 1', [roundId]);
    if (advanced.rows.length) throw new ConflictError('The answer key cannot change after advancement.', 'RESULTS_ALREADY_USED');
    const questionResult = await client.query(
      'SELECT id, options, correct_index FROM event_mcq_questions WHERE round_id = $1 AND id = $2 FOR UPDATE',
      [roundId, questionId]
    );
    const question = questionResult.rows[0];
    if (!question) throw new NotFoundError('Question not found.', 'QUESTION_NOT_FOUND');
    if (correctIndex >= question.options.length) throw new ValidationError('Correct answer must match an option.');
    if (correctIndex === question.correct_index) return { updatedAttempts: 0 };
    const attempts = await client.query(
      'SELECT * FROM event_mcq_attempts WHERE round_id = $1 FOR UPDATE', [roundId]
    );
    if (attempts.rows.some((attempt) => !attempt.submitted_at && new Date() < attempt.expires_at)) {
      throw new ConflictError('Wait for active test attempts to finish.', 'TEST_ATTEMPTS_ACTIVE');
    }
    await client.query('UPDATE event_mcq_questions SET correct_index = $2 WHERE id = $1', [questionId, correctIndex]);
    const questions = await readQuestions(client, roundId);
    for (const attempt of attempts.rows) {
      const { score, maxScore } = gradeMcqAnswers(questions, attempt.answers);
      await client.query(
        `UPDATE event_mcq_attempts SET submitted_at = COALESCE(submitted_at, now()),
          score = $2, max_score = $3 WHERE id = $1`,
        [attempt.id, score, maxScore]
      );
    }
    await recordAuditEvent({ organisationId, actorId: actorUserId, action: 'event.mcq.answer_corrected',
      entityType: 'event_round', entityId: roundId,
      metadata: { eventId, questionId, attemptsRegraded: attempts.rows.length }, client });
    return { updatedAttempts: attempts.rows.length };
  });
}

export async function getMyMcq(organisationId, eventId, roundId, userId) {
  return withTenantTransaction({ organisationId, userId }, async (client) => {
    const round = await getRound(client, organisationId, eventId, roundId);
    if (round.format !== 'mcq') throw new ValidationError('This round is not an MCQ test.');
    const teamId = await getParticipant(client, eventId, round, userId);
    const attempts = await client.query(
      `SELECT * FROM event_mcq_attempts WHERE round_id = $1 AND
        ${round.participation_mode === 'team' ? 'team_id = $2' : 'participant_user_id = $2'}
        ORDER BY attempt_number DESC FOR UPDATE`, [roundId, round.participation_mode === 'team' ? teamId : userId]
    );
    let latest = attempts.rows[0] || null;
    if (latest && !latest.submitted_at && (new Date() >= latest.expires_at || round.status === 'completed')) {
      latest = await finishAttempt(client, latest, await readQuestions(client, roundId));
    }
    const active = latest && !latest.submitted_at && latest.participant_user_id === userId;
    const advancement = round.results_published_at ? await client.query(
      'SELECT status FROM event_round_advancements WHERE round_id = $1 AND team_id = $2',
      [roundId, teamId]
    ) : { rows: [] };
    return {
      round: { id: round.id, name: round.name, status: round.status,
        opensAt: round.submission_opens_at?.toISOString() || null,
        closesAt: round.submission_closes_at?.toISOString() || null,
        durationMinutes: round.mcq_duration_minutes, attemptLimit: round.mcq_attempt_limit,
        participationMode: round.participation_mode,
        canManageTeamAttempt: round.participation_mode === 'individual' || !latest || latest.participant_user_id === userId,
        resultsPublished: Boolean(round.results_published_at),
        qualificationStatus: advancement.rows[0]?.status || null },
      attempt: latest && (round.participation_mode === 'individual' || latest.participant_user_id === userId)
        ? attemptForParticipant(latest, Boolean(round.results_published_at))
        : latest ? { ...attemptForParticipant(latest, Boolean(round.results_published_at)), answers: {} } : null,
      canStart: !round.results_published_at && round.status === 'open' && ['published', 'in_progress'].includes(round.event_status)
        && (!round.submission_opens_at || new Date() >= round.submission_opens_at)
        && (!round.submission_closes_at || new Date() < round.submission_closes_at)
        && (active || (attempts.rows.length < round.mcq_attempt_limit && (!latest || Boolean(latest.submitted_at)))),
      questions: active ? (await readQuestions(client, roundId)).map(questionForParticipant) : [],
    };
  });
}

export async function startMcqAttempt(organisationId, eventId, roundId, userId) {
  return withTenantTransaction({ organisationId, userId }, async (client) => {
    const round = await getRound(client, organisationId, eventId, roundId, true);
    assertOpen(round);
    const teamId = await getParticipant(client, eventId, round, userId);
    const questions = await readQuestions(client, roundId);
    if (!questions.length || !round.mcq_duration_minutes || !round.mcq_attempt_limit) {
      throw new ConflictError('The test is not ready.', 'TEST_NOT_READY');
    }
    const attempts = await client.query(
      `SELECT * FROM event_mcq_attempts WHERE round_id = $1 AND
        ${round.participation_mode === 'team' ? 'team_id = $2' : 'participant_user_id = $2'}
        ORDER BY attempt_number DESC FOR UPDATE`,
      [roundId, round.participation_mode === 'team' ? teamId : userId]
    );
    const latest = attempts.rows[0];
    if (latest && !latest.submitted_at) {
      if (new Date() < latest.expires_at) {
        if (latest.participant_user_id !== userId) {
          throw new ConflictError('A teammate has already started this team attempt.', 'TEAM_ATTEMPT_IN_PROGRESS');
        }
        return { attempt: attemptForParticipant(latest, false), questions: questions.map(questionForParticipant) };
      }
      await finishAttempt(client, latest, questions);
    }
    if (attempts.rows.length >= round.mcq_attempt_limit) {
      throw new ConflictError('No attempts remain for this test.', 'ATTEMPT_LIMIT_REACHED');
    }
    const now = new Date();
    const closesAt = round.submission_closes_at || round.event_closes_at;
    const expiresAt = new Date(Math.min(now.getTime() + round.mcq_duration_minutes * 60_000,
      closesAt ? closesAt.getTime() : Number.MAX_SAFE_INTEGER));
    if (expiresAt <= now) throw new ConflictError('The test window has closed.', 'TEST_CLOSED');
    const created = await client.query(
      `INSERT INTO event_mcq_attempts
        (organisation_id, event_id, round_id, participant_user_id, team_id, team_scoped, attempt_number, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [organisationId, eventId, roundId, userId, teamId,
        round.participation_mode === 'team', attempts.rows.length + 1, expiresAt]
    );
    await recordAuditEvent({ organisationId, actorId: userId, action: 'event.mcq.attempt_started',
      entityType: 'event_mcq_attempt', entityId: created.rows[0].id,
      metadata: { eventId, roundId, attemptNumber: attempts.rows.length + 1 }, client });
    return { attempt: attemptForParticipant(created.rows[0], false), questions: questions.map(questionForParticipant) };
  });
}

export async function saveMcqAnswers(organisationId, eventId, roundId, attemptId, userId, answers, submit = false) {
  return withTenantTransaction({ organisationId, userId }, async (client) => {
    const round = await getRound(client, organisationId, eventId, roundId);
    const attemptResult = await client.query(
      `SELECT * FROM event_mcq_attempts WHERE id = $1 AND round_id = $2 AND event_id = $3
        AND participant_user_id = $4 FOR UPDATE`, [attemptId, roundId, eventId, userId]
    );
    const attempt = attemptResult.rows[0];
    if (!attempt) throw new NotFoundError('Attempt not found.', 'ATTEMPT_NOT_FOUND');
    const teamId = await getParticipant(client, eventId, round, userId);
    if (attempt.team_id !== teamId) throw new AuthorizationError('This attempt belongs to another team.', 'ROUND_NOT_ELIGIBLE');
    if (attempt.submitted_at) throw new ConflictError('This attempt is already submitted.', 'ATTEMPT_SUBMITTED');
    const questions = await readQuestions(client, roundId);
    if (new Date() >= attempt.expires_at || round.status === 'completed') {
      return attemptForParticipant(await finishAttempt(client, attempt, questions), Boolean(round.results_published_at));
    }
    const byId = new Map(questions.map((question) => [question.id, question]));
    for (const [questionId, answer] of Object.entries(answers)) {
      const question = byId.get(questionId);
      if (!question || !Number.isInteger(answer) || answer < 0 || answer >= question.options.length) {
        throw new ValidationError('An answer does not match this test.');
      }
    }
    const updated = await client.query(
      'UPDATE event_mcq_attempts SET answers = $2::jsonb WHERE id = $1 RETURNING *',
      [attemptId, JSON.stringify(answers)]
    );
    const result = submit ? await finishAttempt(client, updated.rows[0], questions) : updated.rows[0];
    if (submit) await recordAuditEvent({ organisationId, actorId: userId, action: 'event.mcq.attempt_submitted',
      entityType: 'event_mcq_attempt', entityId: attemptId, metadata: { eventId, roundId }, client });
    return attemptForParticipant(result, Boolean(round.results_published_at));
  });
}

export async function listMcqResults(organisationId, eventId, roundId, actorUserId) {
  return withTenantTransaction({ organisationId, userId: actorUserId }, async (client) => {
    const round = await getRound(client, organisationId, eventId, roundId);
    if (round.format !== 'mcq') throw new ValidationError('This round is not an MCQ test.');
    const published = await client.query(
      `SELECT id FROM audit_logs WHERE organisation_id = $1 AND entity_type = 'event_round'
        AND entity_id = $2 AND action = 'event.mcq.results_published' LIMIT 1`,
      [organisationId, roundId]
    );
    const result = await client.query(
      `SELECT a.id, a.participant_user_id, u.full_name AS participant_name, a.team_id,
              t.name AS team_name, a.attempt_number, a.started_at, a.submitted_at, a.score, a.max_score
         FROM event_mcq_attempts a
         JOIN users u ON u.id = a.participant_user_id
         LEFT JOIN event_teams t ON t.id = a.team_id
        WHERE a.round_id = $1 AND a.organisation_id = $2
        ORDER BY a.submitted_at DESC NULLS LAST`, [roundId, organisationId]
    );
    return { resultsPublished: Boolean(round.results_published_at), resultsEverPublished: published.rows.length > 0,
      attempts: result.rows.map((row) => ({
      id: row.id, participantUserId: row.participant_user_id, participantName: row.participant_name,
      teamId: row.team_id, teamName: row.team_name, attemptNumber: row.attempt_number,
      submittedAt: row.submitted_at?.toISOString() || null,
      score: row.score === null ? null : Number(row.score),
      maxScore: row.max_score === null ? null : Number(row.max_score),
      })) };
  });
}

export async function releaseMcqResults(organisationId, eventId, roundId, actorUserId, publish) {
  return withTenantTransaction({ organisationId, userId: actorUserId }, async (client) => {
    const round = await getRound(client, organisationId, eventId, roundId, true);
    if (round.format !== 'mcq') throw new ValidationError('This round is not an MCQ test.');
    if (publish && round.status !== 'completed' && (!round.submission_closes_at || new Date() < round.submission_closes_at)) {
      throw new ConflictError('Complete the test or wait for its deadline before releasing results.', 'TEST_NOT_FINISHED');
    }
    if (!publish) {
      const advanced = await client.query(
        'SELECT id FROM event_round_advancements WHERE round_id = $1 LIMIT 1', [roundId]
      );
      if (advanced.rows.length) throw new ConflictError('Results cannot be hidden after teams have been advanced.', 'RESULTS_ALREADY_USED');
    }
    if (publish) {
      const active = await client.query(
        'SELECT id FROM event_mcq_attempts WHERE round_id = $1 AND submitted_at IS NULL AND expires_at > now() LIMIT 1',
        [roundId]
      );
      if (active.rows.length && round.status !== 'completed') {
        throw new ConflictError('Wait for active test attempts to finish.', 'TEST_ATTEMPTS_ACTIVE');
      }
      const expired = await client.query(
        'SELECT * FROM event_mcq_attempts WHERE round_id = $1 AND submitted_at IS NULL FOR UPDATE', [roundId]
      );
      const questions = await readQuestions(client, roundId);
      for (const attempt of expired.rows) await finishAttempt(client, attempt, questions);
    }
    const result = await client.query(
      `UPDATE event_rounds SET results_published_at = CASE WHEN $2 THEN now() ELSE NULL END,
        results_published_by_id = CASE WHEN $2 THEN $3::uuid ELSE NULL END, updated_at = now()
       WHERE id = $1 RETURNING results_published_at`, [roundId, publish, actorUserId]
    );
    await recordAuditEvent({ organisationId, actorId: actorUserId,
      action: publish ? 'event.mcq.results_published' : 'event.mcq.results_unpublished',
      entityType: 'event_round', entityId: roundId, metadata: { eventId }, client });
    return { resultsPublishedAt: result.rows[0].results_published_at?.toISOString() || null };
  });
}

export async function advanceMcqRound(organisationId, eventId, roundId, actorUserId, selections = []) {
  return withTenantTransaction({ organisationId, userId: actorUserId }, async (client) => {
    const round = await getRound(client, organisationId, eventId, roundId, true);
    if (round.format !== 'mcq') throw new ValidationError('This round is not an MCQ test.');
    if (!round.results_published_at) {
      throw new ConflictError('Release results before advancing teams.', 'RESULTS_NOT_PUBLISHED');
    }
    if (round.status !== 'completed' && (!round.submission_closes_at || new Date() < round.submission_closes_at)) {
      throw new ConflictError('Complete the test or wait for its deadline before advancing teams.', 'TEST_NOT_FINISHED');
    }
    const active = await client.query(
      'SELECT id FROM event_mcq_attempts WHERE round_id = $1 AND submitted_at IS NULL AND expires_at > now() LIMIT 1',
      [roundId]
    );
    if (active.rows.length && round.status !== 'completed') {
      throw new ConflictError('Wait for active attempts to finish.', 'TEST_ATTEMPTS_ACTIVE');
    }
    const expired = await client.query(
      'SELECT * FROM event_mcq_attempts WHERE round_id = $1 AND submitted_at IS NULL FOR UPDATE', [roundId]
    );
    const questions = await readQuestions(client, roundId);
    for (const attempt of expired.rows) await finishAttempt(client, attempt, questions);
    const attempts = await client.query(
      `SELECT team_id, participant_user_id, score, max_score FROM event_mcq_attempts
        WHERE round_id = $1 AND submitted_at IS NOT NULL`, [roundId]
    );
    if (!attempts.rows.length) throw new ConflictError('No completed attempts are available.', 'NO_TEST_ATTEMPTS');
    const personBest = new Map();
    for (const row of attempts.rows) {
      const key = round.participation_mode === 'team' ? row.team_id : row.participant_user_id;
      const percent = Number(row.max_score) ? Number(row.score) / Number(row.max_score) * 100 : 0;
      const previous = personBest.get(key);
      if (!previous || percent > previous.percent) personBest.set(key, { teamId: row.team_id, percent });
    }
    const teamValues = new Map();
    for (const value of personBest.values()) {
      const scores = teamValues.get(value.teamId) || [];
      scores.push(value.percent);
      teamValues.set(value.teamId, scores);
    }
    if (round.participation_mode === 'individual' && round.advancement_rule !== 'manual' && !round.team_score_rule) {
      throw new ConflictError('Choose how individual scores become a team score.', 'TEAM_SCORE_RULE_REQUIRED');
    }
    if (round.participation_mode === 'individual' && round.advancement_rule !== 'manual') {
      const memberCounts = await client.query(
        `SELECT team_id, COUNT(*)::int AS count FROM event_team_members
          WHERE event_id = $1 AND team_id = ANY($2::uuid[]) GROUP BY team_id`,
        [eventId, [...teamValues.keys()]]
      );
      for (const item of memberCounts.rows) {
        if ((teamValues.get(item.team_id) || []).length < item.count) {
          throw new ConflictError('Every team member must complete the individual test before automatic team advancement.', 'TEAM_TEST_INCOMPLETE');
        }
      }
    }
    const ranked = [...teamValues].map(([teamId, scores]) => ({
      teamId,
      score: round.participation_mode === 'team' || round.team_score_rule === 'best'
        ? Math.max(...scores)
        : round.team_score_rule === 'lowest'
          ? Math.min(...scores)
          : scores.reduce((sum, score) => sum + score, 0) / scores.length,
    })).sort((a, b) => b.score - a.score);
    if (round.advancement_rule === 'top_n' && !round.advancement_top_n) {
      throw new ConflictError('Set the number of teams to advance.', 'ADVANCEMENT_RULE_INCOMPLETE');
    }
    if (round.advancement_rule === 'score_threshold' && round.advancement_threshold == null) {
      throw new ConflictError('Set the passing percentage.', 'ADVANCEMENT_RULE_INCOMPLETE');
    }
    if (round.advancement_rule === 'manual') {
      if (selections.length !== ranked.length || new Set(selections.map((item) => item.teamId)).size !== ranked.length ||
        selections.some((item) => !teamValues.has(item.teamId))) {
        throw new ValidationError('Choose qualified or eliminated for every team that completed this test.');
      }
    }
    const cutoff = round.advancement_rule === 'top_n'
      ? ranked[Math.min(round.advancement_top_n, ranked.length) - 1].score : null;
    let previousScore = null;
    let rank = 0;
    for (const [index, item] of ranked.entries()) {
      if (item.score !== previousScore) rank = index + 1;
      previousScore = item.score;
      const selected = selections.find((entry) => entry.teamId === item.teamId);
      const qualified = round.advancement_rule === 'manual' ? selected.status === 'qualified'
        : round.advancement_rule === 'top_n' ? item.score >= cutoff
          : item.score >= Number(round.advancement_threshold);
      await client.query(
        `INSERT INTO event_round_advancements
          (organisation_id, event_id, round_id, team_id, status, qualification_score,
           qualification_rank, advanced_by_id, notes, is_manual)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (round_id, team_id) WHERE team_id IS NOT NULL DO UPDATE SET
           status = EXCLUDED.status, qualification_score = EXCLUDED.qualification_score,
           qualification_rank = EXCLUDED.qualification_rank, advanced_by_id = EXCLUDED.advanced_by_id,
           notes = EXCLUDED.notes, is_manual = EXCLUDED.is_manual, updated_at = now()`,
        [organisationId, eventId, roundId, item.teamId, qualified ? 'qualified' : 'eliminated',
          Math.round(item.score * 100) / 100, rank, actorUserId,
          selected?.notes || null, round.advancement_rule === 'manual']
      );
    }
    await client.query('UPDATE event_rounds SET status = \'completed\', updated_at = now() WHERE id = $1', [roundId]);
    await recordAuditEvent({ organisationId, actorId: actorUserId, action: 'event.mcq.teams_advanced',
      entityType: 'event_round', entityId: roundId,
      metadata: { eventId, qualifiedCount: ranked.filter((item) => {
        const selected = selections.find((entry) => entry.teamId === item.teamId);
        return round.advancement_rule === 'manual' ? selected.status === 'qualified'
          : round.advancement_rule === 'top_n' ? item.score >= cutoff
            : item.score >= Number(round.advancement_threshold);
      }).length }, client });
    return { teams: ranked.length };
  });
}

-- Configurable hackathon rounds. Existing rounds retain their historical behaviour.
ALTER TABLE event_rounds
  ADD COLUMN format VARCHAR(24) NOT NULL DEFAULT 'legacy'
    CHECK (format IN ('legacy', 'mcq', 'idea', 'project', 'presentation')),
  ADD COLUMN participation_mode VARCHAR(16) NOT NULL DEFAULT 'team'
    CHECK (participation_mode IN ('individual', 'team')),
  ADD COLUMN team_score_rule VARCHAR(16)
    CHECK (team_score_rule IN ('best', 'average', 'lowest')),
  ADD COLUMN mcq_duration_minutes INTEGER
    CHECK (mcq_duration_minutes BETWEEN 1 AND 360),
  ADD COLUMN mcq_attempt_limit INTEGER
    CHECK (mcq_attempt_limit BETWEEN 1 AND 5),
  ADD COLUMN response_fields JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(response_fields) = 'array');

CREATE TABLE event_mcq_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL,
  event_id UUID NOT NULL,
  round_id UUID NOT NULL,
  position INTEGER NOT NULL CHECK (position >= 1),
  prompt TEXT NOT NULL CHECK (length(trim(prompt)) BETWEEN 2 AND 2000),
  options JSONB NOT NULL CHECK (jsonb_typeof(options) = 'array'),
  correct_index INTEGER NOT NULL CHECK (correct_index BETWEEN 0 AND 5),
  points INTEGER NOT NULL CHECK (points BETWEEN 1 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_mcq_question_round FOREIGN KEY (organisation_id, round_id)
    REFERENCES event_rounds (organisation_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_mcq_question_event_round FOREIGN KEY (event_id, round_id)
    REFERENCES event_rounds (event_id, id) ON DELETE CASCADE,
  CONSTRAINT uq_mcq_question_position UNIQUE (round_id, position)
);
CREATE INDEX idx_mcq_question_round ON event_mcq_questions (organisation_id, round_id, position);

CREATE TABLE event_mcq_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL,
  event_id UUID NOT NULL,
  round_id UUID NOT NULL,
  participant_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  team_id UUID NOT NULL,
  team_scoped BOOLEAN NOT NULL,
  attempt_number INTEGER NOT NULL CHECK (attempt_number BETWEEN 1 AND 5),
  answers JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(answers) = 'object'),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  submitted_at TIMESTAMPTZ,
  score NUMERIC(10, 2),
  max_score NUMERIC(10, 2),
  CONSTRAINT fk_mcq_attempt_round FOREIGN KEY (organisation_id, round_id)
    REFERENCES event_rounds (organisation_id, id) ON DELETE RESTRICT,
  CONSTRAINT fk_mcq_attempt_event_round FOREIGN KEY (event_id, round_id)
    REFERENCES event_rounds (event_id, id) ON DELETE RESTRICT,
  CONSTRAINT fk_mcq_attempt_team FOREIGN KEY (organisation_id, team_id)
    REFERENCES event_teams (organisation_id, id) ON DELETE RESTRICT,
  CONSTRAINT fk_mcq_attempt_event_team FOREIGN KEY (event_id, team_id)
    REFERENCES event_teams (event_id, id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX uq_mcq_attempt_individual ON event_mcq_attempts (round_id, participant_user_id, attempt_number)
  WHERE NOT team_scoped;
CREATE UNIQUE INDEX uq_mcq_attempt_team_number ON event_mcq_attempts (round_id, team_id, attempt_number)
  WHERE team_scoped;
CREATE INDEX idx_mcq_attempt_round ON event_mcq_attempts (organisation_id, round_id, submitted_at);

ALTER TABLE event_mcq_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_mcq_questions FORCE ROW LEVEL SECURITY;
ALTER TABLE event_mcq_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_mcq_attempts FORCE ROW LEVEL SECURITY;

CREATE POLICY mcq_questions_tenant ON event_mcq_questions TO managex_app
  USING (organisation_id = NULLIF(current_setting('app.current_organisation_id', true), '')::uuid)
  WITH CHECK (organisation_id = NULLIF(current_setting('app.current_organisation_id', true), '')::uuid);
CREATE POLICY mcq_attempts_tenant ON event_mcq_attempts TO managex_app
  USING (organisation_id = NULLIF(current_setting('app.current_organisation_id', true), '')::uuid)
  WITH CHECK (organisation_id = NULLIF(current_setting('app.current_organisation_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE, DELETE ON event_mcq_questions, event_mcq_attempts TO managex_app;

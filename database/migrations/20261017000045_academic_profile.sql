-- Participant-owned academic details and event-specific registration requirements.
CREATE TABLE participant_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  institution VARCHAR(200),
  course VARCHAR(200),
  study_year VARCHAR(40),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE participant_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE participant_profiles FORCE ROW LEVEL SECURITY;
CREATE POLICY participant_profiles_self ON participant_profiles TO managex_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
GRANT SELECT, INSERT, UPDATE ON participant_profiles TO managex_app;

ALTER TABLE events ADD COLUMN required_academic_fields TEXT[] NOT NULL DEFAULT '{}'
  CHECK (required_academic_fields <@ ARRAY['institution', 'course', 'studyYear']::text[]);
ALTER TABLE event_registrations ADD COLUMN academic_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb;

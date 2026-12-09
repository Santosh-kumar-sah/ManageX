-- An organiser can allow a verified external account to join one private event.
CREATE TABLE event_participant_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL,
  event_id UUID NOT NULL,
  invited_email VARCHAR(255) NOT NULL,
  invited_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  accepted_user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
  status VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'revoked')),
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_participant_invitation_event FOREIGN KEY (organisation_id, event_id)
    REFERENCES events (organisation_id, id) ON DELETE RESTRICT,
  CONSTRAINT uq_participant_invitation_event_email UNIQUE (event_id, invited_email)
);
CREATE INDEX idx_participant_invitation_event ON event_participant_invitations (organisation_id, event_id);
CREATE INDEX idx_participant_invitation_accepted ON event_participant_invitations (event_id, accepted_user_id);

ALTER TABLE event_participant_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_participant_invitations FORCE ROW LEVEL SECURITY;
CREATE POLICY participant_invitations_tenant ON event_participant_invitations TO managex_app
  USING (
    organisation_id = NULLIF(current_setting('app.current_organisation_id', true), '')::uuid
    OR COALESCE(NULLIF(current_setting('app.current_is_platform_admin', true), ''), 'false')::boolean
  )
  WITH CHECK (
    organisation_id = NULLIF(current_setting('app.current_organisation_id', true), '')::uuid
    OR COALESCE(NULLIF(current_setting('app.current_is_platform_admin', true), ''), 'false')::boolean
  );
GRANT SELECT, INSERT, UPDATE ON event_participant_invitations TO managex_app;

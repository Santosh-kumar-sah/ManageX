-- Organiser-selected destination for event questions. The address is never
-- serialized in a public event response; participants use an email relay.
ALTER TABLE events ADD COLUMN support_contact_email VARCHAR(254);

ALTER TABLE events ADD CONSTRAINT chk_events_support_contact_email
  CHECK (support_contact_email IS NULL OR
    (support_contact_email = btrim(support_contact_email)
      AND support_contact_email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'));

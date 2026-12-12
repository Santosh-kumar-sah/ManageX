import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatPublicEventRow } from './eventService.js';

test('public event response reveals contact availability without the organiser address', () => {
  const date = new Date('2026-12-12T08:00:00.000Z');
  const event = formatPublicEventRow({
    id: '00000000-0000-4000-8000-000000000001',
    organisation_id: '00000000-0000-4000-8000-000000000002',
    title: 'Community event', slug: 'community-event', description: '',
    event_type: 'general_event', status: 'published', visibility: 'public',
    start_at: date, end_at: date, timezone: 'UTC', location_type: 'virtual',
    support_contact_email: 'organiser@example.test', created_at: date, updated_at: date,
  });
  assert.equal(event.hasOrganiserContact, true);
  assert.equal(Object.hasOwn(event, 'supportContactEmail'), false);
  assert.equal(JSON.stringify(event).includes('organiser@example.test'), false);
});

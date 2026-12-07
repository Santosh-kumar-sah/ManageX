import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CreateEventDialog } from './CreateEventDialog';
import { EditEventDialog } from './EditEventDialog';
import type { EventItem } from '@/types/events';

const event: EventItem = {
  id: 'event-1', organisationId: 'org-1', title: 'Hackathon', slug: 'hackathon',
  eventType: 'hackathon', status: 'draft', visibility: 'private',
  startAt: '2026-12-10T09:00:00Z', endAt: '2026-12-10T17:00:00Z',
  timezone: 'UTC', locationType: 'in_person', teamSizeMin: 1, teamSizeMax: 4,
  createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z',
};

describe('organiser team size settings', () => {
  it('shows the saved hackathon limit in the edit form', () => {
    const html = renderToStaticMarkup(
      <EditEventDialog isOpen orgId="org-1" event={event} onClose={() => {}} onEventUpdated={() => {}} />
    );
    expect(html).toContain('Maximum members per team');
    expect(html).toContain('id="edit-team-size-max"');
    expect(html).toContain('value="4"');
    expect(html.indexOf('Event Type')).toBeLessThan(html.indexOf('Maximum members per team'));
  });

  it('does not ask for a team limit for a general event', () => {
    const html = renderToStaticMarkup(
      <CreateEventDialog isOpen orgId="org-1" onClose={() => {}} onEventCreated={() => {}} />
    );
    expect(html).not.toContain('Maximum members per team');
  });
});

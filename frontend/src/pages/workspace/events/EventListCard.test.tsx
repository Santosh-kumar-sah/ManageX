import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { EventListCard } from './EventsPage';
import type { EventItem } from '@/types/events';

const event: EventItem = {
  id: 'event-1', organisationId: 'org-1', title: 'Innotech Tech Event', slug: 'innotech-tech-event',
  description: 'Share ideas and projects.', eventType: 'hackathon', status: 'published', visibility: 'public',
  startAt: '2026-10-30T03:30:00.000Z', endAt: '2026-10-30T09:30:00.000Z', timezone: 'Asia/Kolkata',
  locationType: 'in_person', location: 'Cricket Ground',
  createdAt: '2026-10-01T00:00:00.000Z', updatedAt: '2026-10-01T00:00:00.000Z',
};

function renderCard(item: EventItem) {
  return renderToStaticMarkup(<MemoryRouter><ul><EventListCard evt={item} orgId="org-1" /></ul></MemoryRouter>);
}

describe('EventListCard', () => {
  it('keeps the event link and presents real status, schedule and venue data', () => {
    const html = renderCard(event);
    expect(html).toContain('href="/app/organisations/org-1/events/event-1"');
    expect(html).toContain('Innotech Tech Event');
    expect(html).toContain('Hackathon');
    expect(html).toContain('Public');
    expect(html).toContain('Published');
    expect(html).toContain('dateTime="2026-10-30T03:30:00.000Z"');
    expect(html).toContain('Cricket Ground');
    expect(html).toContain('View event');
  });

  it('uses the existing online location and draft status for a private virtual event', () => {
    const html = renderCard({ ...event, eventType: 'general_event', visibility: 'private', status: 'draft', locationType: 'virtual', location: undefined });
    expect(html).toContain('General event');
    expect(html).toContain('Private');
    expect(html).toContain('Draft');
    expect(html).toContain('Online');
    expect(html).not.toContain('Cricket Ground');
  });
});

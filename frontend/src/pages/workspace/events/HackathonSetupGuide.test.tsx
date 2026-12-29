import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import type { EventItem, EventRound } from '@/types/events';
import { HackathonSetupGuide } from './HackathonSetupGuide';

const event = { id: 'e1', organisationId: 'o1', title: 'Community challenge', slug: 'community-challenge',
  eventType: 'hackathon', status: 'draft', visibility: 'private', startAt: '2026-12-30T09:00:00Z', endAt: '2026-12-30T17:00:00Z',
  timezone: 'UTC', locationType: 'virtual', teamSizeMin: 1, teamSizeMax: 4, createdAt: '', updatedAt: '' } as EventItem;
const round = { id: 'r1', organisationId: 'o1', eventId: 'e1', roundNumber: 1, name: 'Screening', format: 'mcq',
  status: 'pending', advancementRule: 'manual', mcqQuestionCount: 3, createdAt: '', updatedAt: '' } as EventRound;

describe('hackathon setup guide', () => {
  it('uses saved team, round and question data without publishing or revealing a private live link', () => {
    const html = renderToStaticMarkup(<MemoryRouter><HackathonSetupGuide event={event} rounds={[round]} roundsLoading={false}
      criteriaCount={0} judgeCount={0} organisationId="o1" canManageRounds canManageJudging onOpenTab={() => {}} /></MemoryRouter>);
    expect(html).toContain('Team size: 1–4 members');
    expect(html).toContain('3 questions across 1 MCQ round');
    expect(html).toContain('/app/organisations/o1/events/e1/rounds/r1/setup');
    expect(html).not.toContain('Open live participant page');
  });
});

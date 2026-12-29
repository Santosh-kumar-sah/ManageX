import { describe, expect, it } from 'vitest';
import type { EventRound } from '@/types/events';
import { participantRoundView } from './participantRoundView';

const base = { id: 'r1', organisationId: 'o1', eventId: 'e1', roundNumber: 1, name: 'Screening', format: 'mcq', participationMode: 'individual', status: 'open', advancementRule: 'manual', createdAt: '', updatedAt: '' } as EventRound;
const now = Date.parse('2026-12-24T10:00:00Z');

describe('participant round guidance', () => {
  it('uses configured window boundaries and keeps server access as the final check', () => {
    const round = { ...base, submissionOpensAt: '2026-12-24T09:00:00Z', submissionClosesAt: '2026-12-24T11:00:00Z' };
    expect(participantRoundView(round, 'UTC', false, now).action).toBe('Check round access');
    expect(participantRoundView(round, 'UTC', false, now).window).toContain('Closes');
    expect(participantRoundView(round, 'UTC', false, now + 3600000).status).toBe('Closed');
    expect(participantRoundView({ ...round, submissionOpensAt: '2026-12-24T10:30:00Z' }, 'UTC', false, now).status).toBe('Opens soon');
  });

  it('directs team rounds to the team panel without blocking individual rounds', () => {
    expect(participantRoundView({ ...base, participationMode: 'team' }, 'UTC', false, now).action).toBe('Open team');
    expect(participantRoundView(base, 'UTC', false, now).action).toBe('Check round access');
  });

  it('never labels a pending or judged round as accepting responses', () => {
    expect(participantRoundView({ ...base, status: 'pending' }, 'UTC', true, now).status).toBe('Not open yet');
    expect(participantRoundView({ ...base, status: 'judging' }, 'UTC', true, now).status).toBe('Under review');
  });
});

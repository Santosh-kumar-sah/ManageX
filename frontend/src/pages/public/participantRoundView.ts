import { formatEventDateTime } from '@/lib/eventDates';
import type { EventRound } from '@/types/events';

export function participantRoundView(round: EventRound, timeZone: string, hasTeam: boolean, now = Date.now()) {
  const opens = round.submissionOpensAt ? new Date(round.submissionOpensAt).getTime() : null;
  const closes = round.submissionClosesAt ? new Date(round.submissionClosesAt).getTime() : null;
  const beforeWindow = opens !== null && now < opens;
  const afterWindow = closes !== null && now >= closes;
  const needsTeam = round.participationMode !== 'individual' && !hasTeam;
  const window = opens !== null && closes !== null
    ? `Opens ${formatEventDateTime(round.submissionOpensAt, timeZone)} · Closes ${formatEventDateTime(round.submissionClosesAt, timeZone)}`
    : opens !== null ? `Opens ${formatEventDateTime(round.submissionOpensAt, timeZone)}`
      : closes !== null ? `Closes ${formatEventDateTime(round.submissionClosesAt, timeZone)}` : 'Dates to be announced';

  if (round.status === 'completed') return { window, status: 'Completed', action: 'View round', detail: 'This round has ended. Open it to check your saved work and any released result.' };
  if (round.status === 'judging') return { window, status: 'Under review', action: 'View round', detail: 'Responses are under review. Results appear after the organiser releases them.' };
  if (round.status === 'pending') return { window, status: 'Not open yet', action: 'View round', detail: 'The organiser has not opened this round yet.' };
  if (beforeWindow) return { window, status: 'Opens soon', action: 'View round', detail: 'The round opens at the time shown below.' };
  if (afterWindow) return { window, status: 'Closed', action: 'View round', detail: 'The response deadline has passed.' };
  if (needsTeam) return { window, status: 'Open', action: 'Open team', detail: 'Join or create a team before taking part in this round.' };
  return { window, status: 'Open', action: 'Check round access', detail: round.format === 'mcq'
    ? 'The test window is open. Open the round to check your attempt access.'
    : 'The response window is open. Open the round to check your access and submit.' };
}

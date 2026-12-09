import { apiClient, ApiError } from '@/api/client';
import type { EventItem, EventRound } from '@/types/events';

export async function loadEventWithParticipantFallback(eventId: string, isAuthenticated: boolean) {
  try {
    const response = await apiClient<{ event: EventItem }>(`/events/${eventId}`);
    return { event: response.data?.event || null, rounds: null as EventRound[] | null };
  } catch (cause) {
    if (!(cause instanceof ApiError) || cause.statusCode !== 404 || !isAuthenticated) throw cause;
    const response = await apiClient<{ event: EventItem; rounds: EventRound[] }>(
      `/events/${eventId}/participant`
    );
    return { event: response.data?.event || null, rounds: response.data?.rounds || [] };
  }
}

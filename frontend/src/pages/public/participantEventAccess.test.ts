import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient, ApiError } from '@/api/client';
import { loadEventWithParticipantFallback } from './participantEventAccess';

vi.mock('@/api/client', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/api/client')>();
  return { ...original, apiClient: vi.fn() };
});

const mockedClient = vi.mocked(apiClient);

describe('participant event access', () => {
  beforeEach(() => mockedClient.mockReset());

  it('uses public details without a participant request when the event is public', async () => {
    mockedClient.mockResolvedValueOnce({ success: true, data: { event: { id: 'public-event' } } });
    const details = await loadEventWithParticipantFallback('public-event', true);
    expect(details.event?.id).toBe('public-event');
    expect(details.rounds).toBeNull();
    expect(mockedClient).toHaveBeenCalledTimes(1);
  });

  it('loads registered participant details after a private event returns 404', async () => {
    mockedClient.mockRejectedValueOnce(new ApiError('Not found', 404));
    mockedClient.mockResolvedValueOnce({ success: true, data: {
      event: { id: 'private-event' }, rounds: [{ id: 'round-one' }],
    } });
    const details = await loadEventWithParticipantFallback('private-event', true);
    expect(details.event?.id).toBe('private-event');
    expect(details.rounds?.[0]?.id).toBe('round-one');
    expect(mockedClient).toHaveBeenNthCalledWith(2, '/events/private-event/participant');
  });

  it('preserves anonymous and non-404 denials', async () => {
    mockedClient.mockRejectedValueOnce(new ApiError('Not found', 404));
    await expect(loadEventWithParticipantFallback('private-event', false)).rejects.toMatchObject({ statusCode: 404 });
    expect(mockedClient).toHaveBeenCalledTimes(1);
    mockedClient.mockRejectedValueOnce(new ApiError('Forbidden', 403));
    await expect(loadEventWithParticipantFallback('private-event', true)).rejects.toMatchObject({ statusCode: 403 });
    expect(mockedClient).toHaveBeenCalledTimes(2);
  });
});

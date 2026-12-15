import { beforeEach, describe, expect, it, vi } from 'vitest';
import { saveInvitationReturn, takeInvitationReturn } from './invitationReturn';

const path = '/events/417894a6-bed0-40a5-a435-03377c4892e7?invited=1';

describe('private invitation return path', () => {
  beforeEach(() => {
    vi.useRealTimers();
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) || null,
      setItem: (key: string, value: string) => { values.set(key, value); },
      removeItem: (key: string) => { values.delete(key); },
    });
  });

  it('returns a saved event link once after account verification', () => {
    saveInvitationReturn(path);
    expect(takeInvitationReturn()).toBe(path);
    expect(takeInvitationReturn()).toBeNull();
  });

  it('preserves a single-use team invitation link through account verification', () => {
    const teamPath = `${path}#teamInvite=${'a'.repeat(64)}`;
    saveInvitationReturn(teamPath);
    expect(takeInvitationReturn()).toBe(teamPath);
    saveInvitationReturn(`${path}#teamInvite=bad-token`);
    expect(takeInvitationReturn()).toBeNull();
  });

  it('rejects external redirects and expired event links', () => {
    saveInvitationReturn('https://outside.example/login');
    expect(takeInvitationReturn()).toBeNull();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-08T12:00:00Z'));
    saveInvitationReturn(path);
    vi.advanceTimersByTime(31 * 60 * 1000);
    expect(takeInvitationReturn()).toBeNull();
  });
});

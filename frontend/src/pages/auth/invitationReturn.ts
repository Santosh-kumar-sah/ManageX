const KEY = 'managex.privateEventReturn';
const MAX_AGE_MS = 30 * 60 * 1000;
const INVITATION_PATH = /^\/events\/[0-9a-f-]{36}\?invited=1(?:#teamInvite=[0-9a-f]{64})?$/i;

export function saveInvitationReturn(path: string) {
  if (!INVITATION_PATH.test(path)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ path, savedAt: Date.now() }));
  } catch { /* Storage may be unavailable in private browsing. */ }
}

export function takeInvitationReturn(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    localStorage.removeItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as { path?: string; savedAt?: number };
    if (typeof value.path !== 'string' || typeof value.savedAt !== 'number' ||
      Date.now() - value.savedAt > MAX_AGE_MS || value.savedAt > Date.now()) return null;
    return INVITATION_PATH.test(value.path) ? value.path : null;
  } catch { return null; }
}

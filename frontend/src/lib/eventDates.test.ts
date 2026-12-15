import { describe, expect, it } from 'vitest';
import { formatEventDate, formatEventDateTime, formatEventRange } from './eventDates';

describe('event date display', () => {
  it('shows a same-day event once in its own time zone', () => {
    expect(formatEventRange('2026-12-10T03:30:00Z', '2026-12-10T11:30:00Z', 'Asia/Calcutta'))
      .toBe('Thu, 10 Dec 2026 · 9:00 AM–5:00 PM GMT+5:30');
  });

  it('shows both local dates when a UTC-day boundary falls inside an event', () => {
    expect(formatEventRange('2026-12-09T22:30:00Z', '2026-12-10T03:30:00Z', 'Asia/Calcutta'))
      .toBe('Thu, 10 Dec 2026 · 4:00 AM–9:00 AM GMT+5:30');
    expect(formatEventRange('2026-12-10T11:30:00Z', '2026-12-10T20:00:00Z', 'Asia/Calcutta'))
      .toBe('Thu, 10 Dec 2026 · 5:00 PM GMT+5:30 – Fri, 11 Dec 2026 · 1:30 AM GMT+5:30');
  });

  it('keeps both zone labels when daylight-saving time changes during an event', () => {
    expect(formatEventRange('2026-03-08T06:30:00Z', '2026-03-08T07:30:00Z', 'America/New_York'))
      .toBe('Sun, 8 Mar 2026 · 1:30 AM EST–3:30 AM EDT');
  });

  it('uses the event zone for individual dates and handles invalid values', () => {
    expect(formatEventDate('2026-12-09T20:00:00Z', 'Asia/Calcutta')).toBe('Thu, 10 Dec 2026');
    expect(formatEventDateTime('2026-12-10T03:30:00Z', 'Asia/Calcutta'))
      .toBe('Thu, 10 Dec 2026 · 9:00 AM GMT+5:30');
    expect(formatEventRange(null, null, 'Asia/Calcutta')).toBe('Schedule to be confirmed');
  });
});

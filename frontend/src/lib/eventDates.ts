/** Display event instants in the event's own time zone. Stored UTC values stay unchanged. */
function displayZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone });
    return timeZone;
  } catch {
    return 'UTC';
  }
}

function validDate(isoString: string | null | undefined): Date | null {
  if (!isoString) return null;
  const date = new Date(isoString);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateLabel(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone,
  }).format(date);
}

function timeLabel(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric', minute: '2-digit', timeZone,
  }).format(date);
}

function zoneLabel(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' })
    .formatToParts(date).find((part) => part.type === 'timeZoneName')?.value || timeZone;
}

export function formatEventDate(isoString: string | null | undefined, timeZone: string): string {
  const date = validDate(isoString);
  return date ? dateLabel(date, displayZone(timeZone)) : 'Date to be confirmed';
}

export function formatEventDateTime(isoString: string | null | undefined, timeZone: string): string {
  const date = validDate(isoString);
  if (!date) return 'Date to be confirmed';
  const zone = displayZone(timeZone);
  return `${dateLabel(date, zone)} · ${timeLabel(date, zone)} ${zoneLabel(date, zone)}`;
}

export function formatEventRange(
  startAt: string | null | undefined,
  endAt: string | null | undefined,
  timeZone: string
): string {
  const start = validDate(startAt);
  const end = validDate(endAt);
  if (!start || !end) return 'Schedule to be confirmed';
  const zone = displayZone(timeZone);
  const startDate = dateLabel(start, zone);
  const endDate = dateLabel(end, zone);
  const startTime = timeLabel(start, zone);
  const endTime = timeLabel(end, zone);
  const startZone = zoneLabel(start, zone);
  const endZone = zoneLabel(end, zone);
  if (startDate === endDate) {
    return `${startDate} · ${startTime}${startZone === endZone ? '' : ` ${startZone}`}–${endTime} ${endZone}`;
  }
  return `${startDate} · ${startTime} ${startZone} – ${endDate} · ${endTime} ${endZone}`;
}

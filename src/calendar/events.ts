import type { calendar_v3 } from 'googleapis';
import type { CalendarClient } from '../auth/google-client.js';

export type GEvent = calendar_v3.Schema$Event;

/** Color id applied when an event uses the calendar's default color. */
export const DEFAULT_COLOR_ID = '0';

type FetchArgs = {
  readonly calendar: CalendarClient;
  readonly calendarId: string;
  readonly timeMin: Date;
  readonly timeMax: Date;
};

/**
 * Fetch expanded (non-recurring) events between timeMin and timeMax.
 */
export const fetchEvents = async ({ calendar, calendarId, timeMin, timeMax }: FetchArgs): Promise<GEvent[]> => {
  const res = await calendar.events.list({
    calendarId,
    timeMin: timeMin.toISOString(),
    timeMax: timeMax.toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
    maxResults: 250,
  });
  return res.data.items ?? [];
};

/** True if the authenticated user has declined the event. */
export const isDeclinedByMe = (event: GEvent): boolean =>
  (event.attendees ?? []).some((a) => a.self === true && a.responseStatus === 'declined');

/** True if the event should not block availability (shown as "Free" in Google Calendar). */
export const isTransparent = (event: GEvent): boolean => event.transparency === 'transparent';

/** True if Google Calendar marked this as an Out-of-Office event. */
export const isOutOfOffice = (event: GEvent): boolean => event.eventType === 'outOfOffice';

/** True if this is an all-day event (uses `date` instead of `dateTime`). */
export const isAllDay = (event: GEvent): boolean =>
  event.start?.date != null && event.start?.dateTime == null;

/**
 * Events that should be completely ignored by both status and summary logic.
 * Out-of-office and all-day events are excluded from every calculation.
 */
export const isIgnored = (event: GEvent): boolean =>
  isDeclinedByMe(event) || isTransparent(event) || isOutOfOffice(event) || isAllDay(event);

/**
 * True if the event is a meeting with other people.
 * - If attendees list exists and contains anyone besides self → true
 * - If organizer exists and is not self → true (someone else's event added to my calendar)
 */
export const hasOtherAttendees = (event: GEvent): boolean => {
  const attendees = event.attendees ?? [];
  const others = attendees.filter((a) => a.self !== true);
  if (others.length > 0) return true;
  if (event.organizer && event.organizer.self !== true) return true;
  return false;
};

/** Count of attendees excluding self. */
export const countOtherAttendees = (event: GEvent): number =>
  (event.attendees ?? []).filter((a) => a.self !== true).length;

/** Returns the event's colorId, falling back to the calendar-default sentinel. */
export const getEventColorId = (event: GEvent): string => event.colorId ?? DEFAULT_COLOR_ID;

/**
 * Resolve start/end as concrete Date objects.
 * Events may use `dateTime` (timed) or `date` (all-day). All-day events get midnight-to-midnight.
 */
export const getEventRange = (event: GEvent): { start: Date; end: Date } | null => {
  const startStr = event.start?.dateTime ?? event.start?.date;
  const endStr = event.end?.dateTime ?? event.end?.date;
  if (!startStr || !endStr) return null;
  const start = new Date(startStr);
  const end = new Date(endStr);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  return { start, end };
};

/**
 * True if `now` falls inside [start, end) and the event is not ignored.
 * Ignored events: declined, transparent, out-of-office, all-day.
 */
export const isActiveNow = (event: GEvent, now: Date): boolean => {
  if (isIgnored(event)) return false;
  const range = getEventRange(event);
  if (!range) return false;
  const n = now.getTime();
  return n >= range.start.getTime() && n < range.end.getTime();
};

/** True if the event is eligible for time-accounting in the weekly summary. */
export const isCountableForSummary = (event: GEvent): boolean => !isIgnored(event);

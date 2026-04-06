import type { CalendarClient } from '../auth/google-client.js';
import type { StatusEvent, StatusResult } from '../types.js';
import { getColorFor, type ColorPalette } from './colors.js';
import {
  countOtherAttendees,
  fetchEvents,
  getEventColorId,
  getEventRange,
  hasOtherAttendees,
  isActiveNow,
  type GEvent,
} from './events.js';

const ONE_HOUR_MS = 60 * 60 * 1000;

type ComputeArgs = {
  readonly calendar: CalendarClient;
  readonly calendarId: string;
  readonly now: Date;
  readonly palette: ColorPalette;
};

/**
 * Compute the traffic-light availability for `now`.
 *
 * Rules:
 * - 🔴 red    → any active event with other attendees (or organized by someone else)
 * - 🟡 yellow → any active event organized by me with no other attendees (focus time)
 * - 🟢 green  → no active events
 */
export const computeStatus = async ({ calendar, calendarId, now, palette }: ComputeArgs): Promise<StatusResult> => {
  const timeMin = new Date(now.getTime() - ONE_HOUR_MS);
  const timeMax = new Date(now.getTime() + ONE_HOUR_MS);
  const events = await fetchEvents({ calendar, calendarId, timeMin, timeMax });
  const active = events.filter((e) => isActiveNow(e, now));

  if (active.length === 0) {
    return { status: 'green', now: now.toISOString(), event: null };
  }

  const withOthers = active.find(hasOtherAttendees);
  if (withOthers) {
    return { status: 'red', now: now.toISOString(), event: toStatusEvent(withOthers, palette) };
  }

  const first = active[0];
  if (!first) {
    return { status: 'green', now: now.toISOString(), event: null };
  }
  return { status: 'yellow', now: now.toISOString(), event: toStatusEvent(first, palette) };
};

const toStatusEvent = (event: GEvent, palette: ColorPalette): StatusEvent => {
  const range = getEventRange(event);
  const colorId = getEventColorId(event);
  return {
    id: event.id ?? '',
    summary: event.summary ?? '(no title)',
    start: range ? range.start.toISOString() : '',
    end: range ? range.end.toISOString() : '',
    attendeeCount: countOtherAttendees(event),
    colorId,
    color: getColorFor(palette, colorId).background,
  };
};

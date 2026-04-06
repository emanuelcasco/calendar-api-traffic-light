import { startOfWeek } from 'date-fns';
import { fromZonedTime, toZonedTime } from 'date-fns-tz';
import type { CalendarClient } from '../auth/google-client.js';
import type { CategoryBucket, WeeklySummary } from '../types.js';
import { getColorFor, type ColorPalette } from './colors.js';
import {
  DEFAULT_COLOR_ID,
  fetchEvents,
  getEventColorId,
  getEventRange,
  isCountableForSummary,
} from './events.js';

type ComputeArgs = {
  readonly calendar: CalendarClient;
  readonly calendarId: string;
  readonly now: Date;
  readonly timezone: string;
  readonly categories: Readonly<Record<string, string>>;
  readonly palette: ColorPalette;
};

/**
 * Aggregate event durations for the current week (Monday 00:00 local → now)
 * grouped by Google Calendar colorId, then labeled via the categories map.
 */
export const computeWeeklySummary = async ({
  calendar,
  calendarId,
  now,
  timezone,
  categories,
  palette,
}: ComputeArgs): Promise<WeeklySummary> => {
  const weekStart = getMondayStartInTimezone(now, timezone);
  const events = await fetchEvents({ calendar, calendarId, timeMin: weekStart, timeMax: now });

  const bucketMinutes = new Map<string, number>();

  for (const event of events) {
    if (!isCountableForSummary(event)) continue;
    const range = getEventRange(event);
    if (!range) continue;

    const clampedStart = Math.max(range.start.getTime(), weekStart.getTime());
    const clampedEnd = Math.min(range.end.getTime(), now.getTime());
    if (clampedEnd <= clampedStart) continue;

    const minutes = (clampedEnd - clampedStart) / 60000;
    const colorId = getEventColorId(event);
    bucketMinutes.set(colorId, (bucketMinutes.get(colorId) ?? 0) + minutes);
  }

  const buckets: CategoryBucket[] = [...bucketMinutes.entries()]
    .map(([colorId, minutes]) => ({
      colorId,
      label: labelFor(colorId, categories),
      color: getColorFor(palette, colorId).background,
      minutes: round(minutes),
      hours: round(minutes / 60),
    }))
    .sort((a, b) => b.minutes - a.minutes);

  const totalMinutes = round(buckets.reduce((sum, b) => sum + b.minutes, 0));

  return {
    weekStart: weekStart.toISOString(),
    now: now.toISOString(),
    timezone,
    totalMinutes,
    totalHours: round(totalMinutes / 60),
    categories: buckets,
  };
};

/** Returns the UTC instant corresponding to Monday 00:00 of `now`'s week in the given IANA timezone. */
const getMondayStartInTimezone = (now: Date, timezone: string): Date => {
  const zoned = toZonedTime(now, timezone);
  const mondayWall = startOfWeek(zoned, { weekStartsOn: 1 });
  return fromZonedTime(mondayWall, timezone);
};

const labelFor = (colorId: string, categories: Readonly<Record<string, string>>): string => {
  if (colorId === DEFAULT_COLOR_ID) return categories[DEFAULT_COLOR_ID] ?? 'default';
  return categories[colorId] ?? 'uncategorized';
};

const round = (n: number): number => Math.round(n * 100) / 100;

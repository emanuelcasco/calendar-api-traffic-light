import type { CalendarClient } from '../auth/google-client.js';
import { DEFAULT_COLOR_ID } from './events.js';

export type ColorEntry = {
  readonly background: string;
  readonly foreground: string;
};

export type ColorPalette = {
  readonly eventColors: Readonly<Record<string, ColorEntry>>;
  readonly calendarDefault: ColorEntry;
};

const FALLBACK: ColorEntry = { background: '#6ea8ff', foreground: '#ffffff' };

type FetchArgs = {
  readonly calendar: CalendarClient;
  readonly calendarId: string;
};

/**
 * Fetch Google's event color palette + the calendar's own default color
 * (used for events without an explicit colorId).
 */
export const fetchColorPalette = async ({ calendar, calendarId }: FetchArgs): Promise<ColorPalette> => {
  const [colorsRes, calRes] = await Promise.all([
    calendar.colors.get(),
    calendar.calendarList.get({ calendarId }),
  ]);

  const eventColors: Record<string, ColorEntry> = {};
  for (const [id, info] of Object.entries(colorsRes.data.event ?? {})) {
    if (info.background && info.foreground) {
      eventColors[id] = { background: info.background, foreground: info.foreground };
    }
  }

  const calendarDefault: ColorEntry = {
    background: calRes.data.backgroundColor ?? FALLBACK.background,
    foreground: calRes.data.foregroundColor ?? FALLBACK.foreground,
  };

  return { eventColors, calendarDefault };
};

/** Resolve the hex color for an event given its colorId. */
export const getColorFor = (palette: ColorPalette, colorId: string): ColorEntry => {
  if (colorId === DEFAULT_COLOR_ID) return palette.calendarDefault;
  return palette.eventColors[colorId] ?? palette.calendarDefault;
};

/**
 * Build a colorId → background-hex categories map from the API-fetched palette.
 * Replaces the former static categories.json file.
 */
export const buildCategoriesFromPalette = (palette: ColorPalette): Readonly<Record<string, string>> => {
  const categories: Record<string, string> = {
    [DEFAULT_COLOR_ID]: palette.calendarDefault.background,
  };
  for (const [id, entry] of Object.entries(palette.eventColors)) {
    categories[id] = entry.background;
  }
  return categories;
};

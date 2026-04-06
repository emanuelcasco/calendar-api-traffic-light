import type { FastifyInstance } from 'fastify';
import type { CalendarClient } from '../auth/google-client.js';
import type { ColorPalette } from '../calendar/colors.js';
import { computeWeeklySummary } from '../calendar/summary.js';

type Deps = {
  readonly calendar: CalendarClient;
  readonly calendarId: string;
  readonly timezone: string;
  readonly categories: Readonly<Record<string, string>>;
  readonly palette: ColorPalette;
};

/**
 * GET /summary/weekly — returns hours per category since Monday 00:00 local time.
 * Requires X-API-Key header.
 */
export const registerSummaryRoute = (fastify: FastifyInstance, deps: Deps): void => {
  fastify.get('/summary/weekly', { preHandler: [fastify.authenticate] }, async () => {
    const result = await computeWeeklySummary({
      calendar: deps.calendar,
      calendarId: deps.calendarId,
      now: new Date(),
      timezone: deps.timezone,
      categories: deps.categories,
      palette: deps.palette,
    });
    return result;
  });
};

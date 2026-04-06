import type { FastifyInstance } from 'fastify';
import type { CalendarClient } from '../auth/google-client.js';
import type { ColorPalette } from '../calendar/colors.js';
import { computeStatus } from '../calendar/status.js';

type Deps = {
  readonly calendar: CalendarClient;
  readonly calendarId: string;
  readonly palette: ColorPalette;
};

/**
 * GET /status — returns current traffic-light availability.
 * Requires X-API-Key header.
 */
export const registerStatusRoute = (fastify: FastifyInstance, deps: Deps): void => {
  fastify.get('/status', { preHandler: [fastify.authenticate] }, async () => {
    const result = await computeStatus({
      calendar: deps.calendar,
      calendarId: deps.calendarId,
      now: new Date(),
      palette: deps.palette,
    });
    return result;
  });
};

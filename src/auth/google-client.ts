import { google, calendar_v3 } from 'googleapis';
import type { Config } from '../config.js';

export type CalendarClient = calendar_v3.Calendar;

type BuildArgs = {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly refreshToken: string;
};

/**
 * Build an authorized Google Calendar v3 client using an OAuth2 refresh token.
 * The underlying OAuth2Client automatically refreshes access tokens on demand.
 */
export const buildCalendarClient = ({ clientId, clientSecret, refreshToken }: BuildArgs): CalendarClient => {
  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return google.calendar({ version: 'v3', auth: oauth2Client });
};

/**
 * Convenience wrapper that pulls credentials from a Config object.
 */
export const buildCalendarClientFromConfig = (config: Config): CalendarClient =>
  buildCalendarClient({
    clientId: config.googleClientId,
    clientSecret: config.googleClientSecret,
    refreshToken: config.googleRefreshToken,
  });

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { config as loadEnv } from 'dotenv';
import { z } from 'zod';

loadEnv();

export type Config = {
  readonly googleClientId: string;
  readonly googleClientSecret: string;
  readonly googleRefreshToken: string;
  readonly apiKey: string;
  readonly calendarId: string;
  readonly host: string;
  readonly port: number;
  readonly timezone: string;
  readonly categories: Readonly<Record<string, string>>;
};

const envSchema = z.object({
  GOOGLE_CLIENT_ID: z.string().min(1, 'GOOGLE_CLIENT_ID is required'),
  GOOGLE_CLIENT_SECRET: z.string().min(1, 'GOOGLE_CLIENT_SECRET is required'),
  GOOGLE_REFRESH_TOKEN: z.string().min(1, 'GOOGLE_REFRESH_TOKEN is required (run `npm run authorize` to obtain)'),
  API_KEY: z.string().min(16, 'API_KEY must be at least 16 characters'),
  CALENDAR_ID: z.string().default('primary'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(3000),
  TIMEZONE: z.string().optional(),
});

const categoriesSchema = z.record(z.string(), z.string());

/**
 * Read and validate environment variables + categories.json mapping.
 * Throws if any required env var is missing or categories.json is malformed.
 */
export const loadConfig = (): Config => {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  const env = parsed.data;
  const categoriesPath = resolve(process.cwd(), 'categories.json');
  const rawCategories = JSON.parse(readFileSync(categoriesPath, 'utf8')) as unknown;
  const categoriesParsed = categoriesSchema.safeParse(rawCategories);
  if (!categoriesParsed.success) {
    throw new Error(`Invalid categories.json: expected { [colorId: string]: string }`);
  }

  const timezone = env.TIMEZONE ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  return {
    googleClientId: env.GOOGLE_CLIENT_ID,
    googleClientSecret: env.GOOGLE_CLIENT_SECRET,
    googleRefreshToken: env.GOOGLE_REFRESH_TOKEN,
    apiKey: env.API_KEY,
    calendarId: env.CALENDAR_ID,
    host: env.HOST,
    port: env.PORT,
    timezone,
    categories: categoriesParsed.data,
  };
};

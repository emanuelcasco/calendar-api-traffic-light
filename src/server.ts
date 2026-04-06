import { resolve } from 'node:path';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
import { buildCalendarClientFromConfig } from './auth/google-client.js';
import { buildCategoriesFromPalette, fetchColorPalette } from './calendar/colors.js';
import { loadConfig } from './config.js';
import apiKeyAuth from './plugins/api-key-auth.js';
import { registerStatusRoute } from './routes/status.js';
import { registerSummaryRoute } from './routes/summary.js';

const start = async (): Promise<void> => {
  const config = loadConfig();
  const calendar = buildCalendarClientFromConfig(config);
  const palette = await fetchColorPalette({ calendar, calendarId: config.calendarId });
  const categories = buildCategoriesFromPalette(palette);

  const fastify = Fastify({ logger: true });

  fastify.get('/health', async () => ({ ok: true }));

  await fastify.register(fastifyStatic, {
    root: resolve(process.cwd(), 'public'),
    prefix: '/',
  });

  await fastify.register(apiKeyAuth, { apiKey: config.apiKey });

  registerStatusRoute(fastify, { calendar, calendarId: config.calendarId, palette });
  registerSummaryRoute(fastify, {
    calendar,
    calendarId: config.calendarId,
    timezone: config.timezone,
    categories,
    palette,
  });

  try {
    await fastify.listen({ host: config.host, port: config.port });
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

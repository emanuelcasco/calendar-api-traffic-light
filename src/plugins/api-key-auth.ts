import { timingSafeEqual } from 'node:crypto';
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';

type Options = {
  readonly apiKey: string;
};

/**
 * Fastify plugin that decorates the instance with an `authenticate` preHandler.
 * Routes that need API-key protection should set `preHandler: [fastify.authenticate]`.
 *
 * Compares the X-API-Key header against the configured key using a constant-time
 * comparison to prevent timing attacks.
 */
const apiKeyAuthPlugin: FastifyPluginAsync<Options> = async (fastify, opts) => {
  const expected = Buffer.from(opts.apiKey, 'utf8');

  const authenticate = async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    const header = request.headers['x-api-key'];
    const provided = typeof header === 'string' ? header : Array.isArray(header) ? header[0] : undefined;

    if (!provided) {
      reply.code(401).send({ error: 'unauthorized', message: 'missing X-API-Key header' });
      return;
    }

    const providedBuf = Buffer.from(provided, 'utf8');
    if (providedBuf.length !== expected.length || !timingSafeEqual(providedBuf, expected)) {
      reply.code(401).send({ error: 'unauthorized', message: 'invalid API key' });
      return;
    }
  };

  fastify.decorate('authenticate', authenticate);
};

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export default fp(apiKeyAuthPlugin, { name: 'api-key-auth' });

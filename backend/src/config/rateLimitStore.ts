import { createClient } from 'redis';
import { RedisReply, RedisStore } from 'rate-limit-redis';
import { RuntimeConfig } from './runtime.js';

export class RateLimitStoreUnavailableError extends Error {
  constructor() {
    super('Shared rate-limit storage is temporarily unavailable. Please retry shortly.');
    this.name = 'RateLimitStoreUnavailableError';
  }
}

export interface SharedRateLimitStore {
  createStore(prefix: string): RedisStore;
  isReady(): boolean;
  close(): Promise<void>;
}

/** Production must connect to Redis/Valkey before the API starts; there is no memory fallback. */
export async function connectSharedRateLimitStore(config: RuntimeConfig): Promise<SharedRateLimitStore | undefined> {
  if (config.rateLimitStore === 'memory') return undefined;
  if (!config.rateLimitRedisUrl) throw new Error('RATE_LIMIT_REDIS_URL is required when RATE_LIMIT_STORE=redis');

  const client = createClient({ url: config.rateLimitRedisUrl });
  client.on('error', (error) => {
    console.error('Shared rate-limit store connection error:', error instanceof Error ? error.name : 'Unknown error');
  });
  try {
    await client.connect();
  } catch {
    client.destroy();
    throw new Error('RATE_LIMIT_REDIS_URL connection failed; refusing to start without shared rate limits');
  }

  return {
    createStore(prefix) {
      return new RedisStore({
        prefix,
        sendCommand: async (...args: string[]): Promise<RedisReply> => {
          if (!client.isReady) throw new RateLimitStoreUnavailableError();
          try {
            return await client.sendCommand(args) as RedisReply;
          } catch {
            throw new RateLimitStoreUnavailableError();
          }
        },
      });
    },
    isReady: () => client.isReady,
    async close() {
      if (client.isOpen) await client.quit();
    },
  };
}

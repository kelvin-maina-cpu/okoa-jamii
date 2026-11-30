import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockRedis = vi.hoisted(() => ({
  client: {
    isReady: true,
    isOpen: true,
    on: vi.fn(),
    connect: vi.fn(),
    sendCommand: vi.fn(),
    quit: vi.fn(),
    destroy: vi.fn(),
  },
}));

vi.mock('redis', () => ({ createClient: vi.fn(() => mockRedis.client) }));

import { RedisStore } from 'rate-limit-redis';
import { Options as RateLimitOptions } from 'express-rate-limit';
import { connectSharedRateLimitStore, RateLimitStoreUnavailableError } from './rateLimitStore.js';

const config = {
  port: 5000,
  allowedOrigins: ['https://dashboard.example.com'],
  escalationCheckIntervalMs: 60_000,
  trustProxyCidrs: ['10.0.0.0/8'],
  rateLimitStore: 'redis' as const,
  rateLimitRedisUrl: 'rediss://redis.example.com:6379',
};

describe('shared rate-limit store connection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRedis.client.isReady = true;
    mockRedis.client.isOpen = true;
    mockRedis.client.connect.mockResolvedValue(undefined);
    mockRedis.client.sendCommand.mockResolvedValue('script-sha');
    mockRedis.client.quit.mockResolvedValue('OK');
  });

  it('creates Redis stores through one shared client and closes the client cleanly', async () => {
    const provider = await connectSharedRateLimitStore(config);
    expect(provider?.isReady()).toBe(true);
    expect(provider?.createStore('okoa:rate-limit:api:')).toBeInstanceOf(RedisStore);
    expect(provider?.createStore('okoa:rate-limit:auth:')).toBeInstanceOf(RedisStore);
    await provider?.close();
    expect(mockRedis.client.connect).toHaveBeenCalledOnce();
    expect(mockRedis.client.quit).toHaveBeenCalledOnce();
  });

  it('fails startup instead of falling back when Redis cannot connect', async () => {
    mockRedis.client.connect.mockRejectedValue(new Error('connection details must not leak'));
    await expect(connectSharedRateLimitStore(config)).rejects.toThrow('RATE_LIMIT_REDIS_URL connection failed');
    expect(mockRedis.client.destroy).toHaveBeenCalledOnce();
  });

  it('converts command failures into a closed, retryable store error', async () => {
    const provider = await connectSharedRateLimitStore(config);
    const store = provider!.createStore('okoa:test:');
    mockRedis.client.sendCommand.mockRejectedValue(new Error('private Redis error details'));
    let failure: unknown;
    try { await store.init({ windowMs: 1_000 } as RateLimitOptions); }
    catch (error) { failure = error; }
    expect(failure).toBeDefined();
    let cause = failure;
    while (cause && typeof cause === 'object' && 'cause' in cause) cause = cause.cause;
    expect(cause).toBeInstanceOf(RateLimitStoreUnavailableError);
  });

  it('uses memory only when the validated runtime explicitly selects that development mode', async () => {
    const memoryConfig = { ...config, rateLimitStore: 'memory' as const, rateLimitRedisUrl: undefined };
    await expect(connectSharedRateLimitStore(memoryConfig)).resolves.toBeUndefined();
    expect(mockRedis.client.connect).not.toHaveBeenCalled();
  });
});

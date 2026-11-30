import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { RateLimitStoreUnavailableError } from './config/rateLimitStore.js';
import { signAccessToken } from './utils/jwt.js';
import { Store } from 'express-rate-limit';

const originalJwtSecret = process.env.JWT_SECRET;
afterEach(() => {
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
});

describe('configured authentication and SOS rate limits', () => {
  it('returns an explicit retryable 429 on repeated authentication attempts', async () => {
    process.env.JWT_SECRET = 'test-rate-limit-secret-that-is-long-enough';
    const app = createApp({ rateLimits: { api: 100, authentication: 1, incident: 2 }, skipRateLimitsInTests: false });
    expect((await request(app).post('/api/auth/login').send({})).status).toBe(400);
    const blocked = await request(app).post('/api/auth/login').send({});
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toMatch(/^\d+$/);
    expect(blocked.body).toMatchObject({ error: 'Too many authentication attempts. Try again later.' });
  });

  it('applies the incident limiter to the authenticated locationless SOS endpoint', async () => {
    process.env.JWT_SECRET = 'test-rate-limit-secret-that-is-long-enough';
    const app = createApp({ rateLimits: { api: 100, authentication: 10, incident: 1 }, skipRateLimitsInTests: false });
    const token = signAccessToken('64b000000000000000000001', 'Citizen');
    const sendInvalidSyntheticBody = () => request(app)
      .post('/api/incidents/sos')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    expect((await sendInvalidSyntheticBody()).status).toBe(400);
    const blocked = await sendInvalidSyntheticBody();
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toMatch(/^\d+$/);
  });

  it('fails closed with 503 and retry information when the shared store fails', async () => {
    const unavailableStore: Store = {
      increment: async () => { throw new RateLimitStoreUnavailableError(); },
      decrement: () => undefined,
      resetKey: () => undefined,
    };
    const app = createApp({
      createRateLimitStore: () => unavailableStore,
      skipRateLimitsInTests: false,
    });
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(503);
    expect(response.headers['retry-after']).toBe('5');
    expect(response.body.error).toContain('Rate limiting is temporarily unavailable');
  });
});

import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { configureProxyTrust } from '../config/runtime.js';
import { createRateLimiters } from './rateLimiters.js';

function createIpHarness(trustedProxyCidrs: string[], simulateProxy = false) {
  const app = express();
  configureProxyTrust(app, trustedProxyCidrs);
  if (simulateProxy) {
    // Model a trusted one-hop ingress proxy that appends the socket's actual client IP.
    app.use((req, _res, next) => {
      Object.defineProperty(req.socket, 'remoteAddress', { configurable: true, value: '10.0.0.1' });
      next();
    });
  }
  app.get('/client-ip', (req, res) => res.json({ ip: req.ip }));
  return app;
}

function createLimitedHarness(limit: number) {
  const app = express();
  const limiters = createRateLimiters({ limits: { api: limit }, skipInTest: false });
  app.use('/api', limiters.apiRateLimiter);
  app.get('/api/test', (_req, res) => res.status(200).json({ ok: true }));
  return app;
}

describe('proxy IP and per-client rate limiting', () => {
  it('uses the socket address and ignores spoofed forwarding headers from an untrusted peer', async () => {
    const app = createIpHarness([]);
    const response = await request(app).get('/client-ip').set('X-Forwarded-For', '198.51.100.77');
    expect(response.status).toBe(200);
    expect(response.body.ip).not.toBe('198.51.100.77');
  });

  it('uses the client address appended by the configured trusted proxy, not a prepended spoof', async () => {
    const app = createIpHarness(['10.0.0.0/8'], true);
    const first = await request(app).get('/client-ip').set('X-Forwarded-For', '198.51.100.77, 203.0.113.10');
    const second = await request(app).get('/client-ip').set('X-Forwarded-For', '192.0.2.44, 203.0.113.10');
    const otherClient = await request(app).get('/client-ip').set('X-Forwarded-For', '198.51.100.77, 203.0.113.11');
    expect(first.body.ip).toBe('203.0.113.10');
    expect(second.body.ip).toBe('203.0.113.10');
    expect(otherClient.body.ip).toBe('203.0.113.11');
  });

  it('returns 429 with Retry-After at the limit and applies quotas independently by client IP', async () => {
    const app = express();
    configureProxyTrust(app, ['10.0.0.0/8']);
    app.use((req, _res, next) => {
      Object.defineProperty(req.socket, 'remoteAddress', { configurable: true, value: '10.0.0.1' });
      next();
    });
    const limiters = createRateLimiters({ limits: { api: 1 }, skipInTest: false });
    app.use('/api', limiters.apiRateLimiter);
    app.get('/api/test', (_req, res) => res.status(200).json({ ok: true }));

    expect((await request(app).get('/api/test').set('X-Forwarded-For', '203.0.113.20')).status).toBe(200);
    const blocked = await request(app).get('/api/test').set('X-Forwarded-For', '203.0.113.20');
    expect(blocked.status).toBe(429);
    expect(blocked.headers['retry-after']).toMatch(/^\d+$/);
    expect(blocked.body).toMatchObject({ error: 'Too many API requests. Try again later.' });
    expect((await request(app).get('/api/test').set('X-Forwarded-For', '203.0.113.21')).status).toBe(200);
  });

  it('starts a fresh in-memory window when a new process limiter instance is created', async () => {
    const app = createLimitedHarness(1);
    expect((await request(app).get('/api/test')).status).toBe(200);
    expect((await request(app).get('/api/test')).status).toBe(429);
    const restartedProcess = createLimitedHarness(1);
    expect((await request(restartedProcess).get('/api/test')).status).toBe(200);
  });
});

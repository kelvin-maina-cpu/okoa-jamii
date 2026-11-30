import { describe, expect, it } from 'vitest';
import { parseAllowedOrigins, validateRuntimeConfig } from './runtime.js';

const productionEnvironment: NodeJS.ProcessEnv = {
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb+srv://example.mongodb.net/okoa',
  JWT_SECRET: 'a-production-secret-that-is-long-enough',
  CORS_ORIGIN: 'https://dashboard.example.com',
  TRUST_PROXY_CIDRS: '10.0.0.0/8,192.168.0.0/16',
  RATE_LIMIT_STORE: 'redis',
  RATE_LIMIT_REDIS_URL: 'rediss://rate-limits.example.com:6379',
  OKOA_SMS_PROVIDER: 'none',
  OKOA_SMS_REAL_PROVIDER_ENABLED: 'false',
};

describe('production runtime configuration', () => {
  it('accepts valid production settings without exposing their values', () => {
    expect(validateRuntimeConfig(productionEnvironment)).toEqual({
      port: 5000,
      allowedOrigins: ['https://dashboard.example.com'],
      escalationCheckIntervalMs: 60000,
      trustProxyCidrs: ['10.0.0.0/8', '192.168.0.0/16'],
      rateLimitStore: 'redis',
      rateLimitRedisUrl: 'rediss://rate-limits.example.com:6379',
    });
  });

  it.each([
    ['missing database URI', { MONGODB_URI: '' }, 'MONGODB_URI is required'],
    ['short JWT secret', { JWT_SECRET: 'too-short' }, 'JWT_SECRET must contain at least 32 characters'],
    ['wildcard origin', { CORS_ORIGIN: '*' }, 'exact origins'],
    ['origin path', { CORS_ORIGIN: 'https://dashboard.example.com/admin' }, 'without wildcards, paths'],
    ['insecure origin', { CORS_ORIGIN: 'http://dashboard.example.com' }, 'must use HTTPS'],
    ['localhost origin', { CORS_ORIGIN: 'https://localhost' }, 'local development host'],
    ['invalid scheduler interval', { INCIDENT_ESCALATION_CHECK_INTERVAL_MS: 'NaN' }, 'must be an integer'],
    ['missing proxy CIDRs', { TRUST_PROXY_CIDRS: '' }, 'must list the exact ingress proxy'],
    ['boolean proxy trust', { TRUST_PROXY_CIDRS: 'true' }, 'IP addresses or valid IPv4/IPv6 CIDRs'],
    ['invalid proxy CIDR', { TRUST_PROXY_CIDRS: '10.0.0.0/80' }, 'IP addresses or valid IPv4/IPv6 CIDRs'],
    ['memory store in production', { RATE_LIMIT_STORE: 'memory' }, 'RATE_LIMIT_STORE=redis is required'],
    ['missing Redis URL', { RATE_LIMIT_REDIS_URL: '' }, 'RATE_LIMIT_REDIS_URL is required'],
    ['invalid Redis URL scheme', { RATE_LIMIT_REDIS_URL: 'https://redis.example.com' }, 'redis:// or rediss://'],
  ])('rejects %s', (_caseName, overrides, message) => {
    expect(() => validateRuntimeConfig({ ...productionEnvironment, ...overrides })).toThrow(message);
  });

  it('rejects unknown and mock SMS providers in production', () => {
    expect(() => validateRuntimeConfig({ ...productionEnvironment, OKOA_SMS_PROVIDER: 'future-provider' }))
      .toThrow('OKOA_SMS_PROVIDER must be none');
    expect(() => validateRuntimeConfig({ ...productionEnvironment, OKOA_SMS_PROVIDER: 'mock' }))
      .toThrow('A real SMS provider is not implemented');
  });

  it('keeps local development CORS defaults and accepts exact HTTPS allowlists', () => {
    expect(parseAllowedOrigins({ NODE_ENV: 'development' })).toEqual(['http://localhost:3000']);
    expect(parseAllowedOrigins({ NODE_ENV: 'production', CORS_ORIGIN: 'https://dashboard.example.com,https://admin.example.com' }))
      .toEqual(['https://dashboard.example.com', 'https://admin.example.com']);
  });
});

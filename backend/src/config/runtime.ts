import { isIP } from 'node:net';

export interface RuntimeConfig {
  port: number;
  allowedOrigins: string[];
  escalationCheckIntervalMs: number;
  trustProxyCidrs: string[];
  rateLimitStore: 'memory' | 'redis';
  rateLimitRedisUrl?: string;
}

export function parseTrustProxyCidrs(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = env.TRUST_PROXY_CIDRS?.trim();
  if (!raw) {
    if (env.NODE_ENV === 'production') throw new Error('TRUST_PROXY_CIDRS must list the exact ingress proxy IPs or CIDRs in production');
    return [];
  }
  const cidrs = raw.split(',').map((entry) => entry.trim());
  if (cidrs.some((entry) => !entry)) throw new Error('TRUST_PROXY_CIDRS contains an empty entry');
  for (const cidr of cidrs) {
    const [address, prefix, ...extra] = cidr.split('/');
    const family = isIP(address);
    const maxPrefix = family === 4 ? 32 : family === 6 ? 128 : 0;
    const prefixValue = prefix === undefined ? maxPrefix : Number(prefix);
    if (!family || extra.length || !Number.isInteger(prefixValue) || prefixValue < 0 || prefixValue > maxPrefix) {
      throw new Error('TRUST_PROXY_CIDRS entries must be IP addresses or valid IPv4/IPv6 CIDRs; booleans and hop counts are not allowed');
    }
  }
  return cidrs;
}

export function configureProxyTrust(
  app: { set(name: string, value: unknown): unknown },
  cidrs = parseTrustProxyCidrs(),
): void {
  app.set('trust proxy', cidrs);
}

export function parseAllowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const raw = env.CORS_ORIGIN?.trim();
  if (!raw) {
    if (env.NODE_ENV === 'production') throw new Error('CORS_ORIGIN must contain exact HTTPS dashboard origins in production');
    return ['http://localhost:3000'];
  }

  const origins = raw.split(',').map((origin) => origin.trim()).filter(Boolean);
  if (!origins.length) throw new Error('CORS_ORIGIN must contain at least one allowed origin');
  for (const origin of origins) {
    if (origin === '*') throw new Error('CORS_ORIGIN entries must be exact origins; wildcards are not permitted');
    let parsed: URL;
    try { parsed = new URL(origin); }
    catch { throw new Error('CORS_ORIGIN entries must be valid origins without paths or credentials'); }
    if (origin === '*' || parsed.origin !== origin || parsed.username || parsed.password || parsed.search || parsed.hash) {
      throw new Error('CORS_ORIGIN entries must be exact origins without wildcards, paths, credentials, queries, or fragments');
    }
    if (env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
      throw new Error('CORS_ORIGIN entries must use HTTPS in production');
    }
    const host = parsed.hostname.toLowerCase();
    if (env.NODE_ENV === 'production' && (host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '[::1]')) {
      throw new Error('CORS_ORIGIN must not use a local development host in production');
    }
  }
  return origins;
}

export function validateRuntimeConfig(env: NodeJS.ProcessEnv = process.env): RuntimeConfig {
  const rawPort = env.PORT?.trim() || '5000';
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer between 1 and 65535');

  const rawEscalationCheck = env.INCIDENT_ESCALATION_CHECK_INTERVAL_MS?.trim() || '60000';
  const escalationCheckIntervalMs = Number(rawEscalationCheck);
  if (!Number.isInteger(escalationCheckIntervalMs) || escalationCheckIntervalMs < 15_000) {
    throw new Error('INCIDENT_ESCALATION_CHECK_INTERVAL_MS must be an integer of at least 15000');
  }
  const rawEscalationAfter = env.INCIDENT_ESCALATION_AFTER_MINUTES?.trim() || '30';
  const escalationAfterMinutes = Number(rawEscalationAfter);
  if (!Number.isInteger(escalationAfterMinutes) || escalationAfterMinutes < 1) {
    throw new Error('INCIDENT_ESCALATION_AFTER_MINUTES must be a positive integer');
  }

  const allowedOrigins = parseAllowedOrigins(env);
  const trustProxyCidrs = parseTrustProxyCidrs(env);
  const configuredStore = env.RATE_LIMIT_STORE?.trim().toLowerCase();
  const rateLimitStore = configuredStore || 'memory';
  if (rateLimitStore !== 'memory' && rateLimitStore !== 'redis') {
    throw new Error('RATE_LIMIT_STORE must be memory or redis');
  }
  if (env.NODE_ENV === 'production' && rateLimitStore !== 'redis') {
    throw new Error('RATE_LIMIT_STORE=redis is required in production; in-memory limits are not shared or restart-persistent');
  }
  let rateLimitRedisUrl: string | undefined;
  if (rateLimitStore === 'redis') {
    const rawRedisUrl = env.RATE_LIMIT_REDIS_URL?.trim();
    if (!rawRedisUrl) throw new Error('RATE_LIMIT_REDIS_URL is required when RATE_LIMIT_STORE=redis');
    let parsedRedisUrl: URL;
    try { parsedRedisUrl = new URL(rawRedisUrl); }
    catch { throw new Error('RATE_LIMIT_REDIS_URL must be a valid redis:// or rediss:// URL'); }
    if (!['redis:', 'rediss:'].includes(parsedRedisUrl.protocol) || !parsedRedisUrl.hostname) {
      throw new Error('RATE_LIMIT_REDIS_URL must be a valid redis:// or rediss:// URL');
    }
    rateLimitRedisUrl = rawRedisUrl;
  }
  if (env.NODE_ENV === 'production') {
    const mongoUri = env.MONGODB_URI?.trim();
    if (!mongoUri) throw new Error('MONGODB_URI is required in production');
    let mongoScheme: string;
    try { mongoScheme = new URL(mongoUri).protocol; }
    catch { throw new Error('MONGODB_URI must be a valid MongoDB connection URI'); }
    if (mongoScheme !== 'mongodb:' && mongoScheme !== 'mongodb+srv:') {
      throw new Error('MONGODB_URI must use mongodb:// or mongodb+srv://');
    }
    if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must contain at least 32 characters in production');
    const smsProvider = (env.OKOA_SMS_PROVIDER || 'none').toLowerCase();
    if (!['none', 'mock', 'kenyan'].includes(smsProvider)) throw new Error('OKOA_SMS_PROVIDER must be none until a provider is implemented');
    if (smsProvider !== 'none' || env.OKOA_SMS_REAL_PROVIDER_ENABLED === 'true') {
      throw new Error('A real SMS provider is not implemented; keep OKOA_SMS_PROVIDER=none and OKOA_SMS_REAL_PROVIDER_ENABLED=false');
    }
  }

  return { port, allowedOrigins, escalationCheckIntervalMs, trustProxyCidrs, rateLimitStore, rateLimitRedisUrl };
}

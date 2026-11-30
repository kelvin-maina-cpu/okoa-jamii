import rateLimit, { RateLimitRequestHandler, Store } from 'express-rate-limit';
import { Request, Response } from 'express';

export interface RateLimitPolicies {
  api: number;
  authentication: number;
  incident: number;
}

export interface RateLimiterFactoryOptions {
  createStore?: (prefix: string) => Store;
  limits?: Partial<RateLimitPolicies>;
  skipInTest?: boolean;
}

export interface RateLimiterSet {
  apiRateLimiter: RateLimitRequestHandler;
  authRateLimiter: RateLimitRequestHandler;
  incidentRateLimiter: RateLimitRequestHandler;
}

export const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
export const DEFAULT_RATE_LIMITS: RateLimitPolicies = { api: 600, authentication: 30, incident: 60 };

function maybeSkipInTests(handler: RateLimitRequestHandler, skipInTest: boolean): RateLimitRequestHandler {
  if (!skipInTest) return handler;
  return ((req, res, next) => {
    if (process.env.NODE_ENV === 'test') next();
    else handler(req, res, next);
  }) as RateLimitRequestHandler;
}

function makeLimiter(
  name: keyof RateLimitPolicies,
  prefix: string,
  message: string,
  limit: number,
  createStore?: (prefix: string) => Store,
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    identifier: `okoa-${name}`,
    ...(createStore ? { store: createStore(prefix) } : {}),
    passOnStoreError: false,
    handler: (req: Request, res: Response) => {
      const resetAt = (req as Request & { rateLimit?: { resetTime?: Date } }).rateLimit?.resetTime?.getTime();
      const retryAfterSeconds = Math.max(1, Math.ceil(((resetAt ?? Date.now() + RATE_LIMIT_WINDOW_MS) - Date.now()) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({ error: message, retryAfterSeconds });
    },
  });
}

export function createRateLimiters(options: RateLimiterFactoryOptions = {}): RateLimiterSet {
  const limits = { ...DEFAULT_RATE_LIMITS, ...options.limits };
  const skipInTest = options.skipInTest ?? process.env.NODE_ENV === 'test';
  return {
    apiRateLimiter: maybeSkipInTests(makeLimiter('api', 'okoa:rate-limit:api:', 'Too many API requests. Try again later.', limits.api, options.createStore), skipInTest),
    authRateLimiter: maybeSkipInTests(makeLimiter('authentication', 'okoa:rate-limit:auth:', 'Too many authentication attempts. Try again later.', limits.authentication, options.createStore), skipInTest),
    incidentRateLimiter: maybeSkipInTests(makeLimiter('incident', 'okoa:rate-limit:incident:', 'Too many incident submissions. Try again shortly.', limits.incident, options.createStore), skipInTest),
  };
}

const defaultLimiters = createRateLimiters();
export const { apiRateLimiter, authRateLimiter, incidentRateLimiter } = defaultLimiters;

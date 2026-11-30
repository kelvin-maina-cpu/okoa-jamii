import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { createAuthRoutes } from './routes/authRoutes.js';
import { createIncidentRoutes } from './routes/incidentRoutes.js';
import { alertRoutes } from './routes/alertRoutes.js';
import { analyticsRoutes } from './routes/analyticsRoutes.js';
import { auditRoutes } from './routes/auditRoutes.js';
import { notificationRoutes } from './routes/notificationRoutes.js';
import { createRateLimiters, RateLimitPolicies } from './middleware/rateLimiters.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { configureProxyTrust, parseAllowedOrigins } from './config/runtime.js';
import mongoose from 'mongoose';
import { RateLimitStoreUnavailableError } from './config/rateLimitStore.js';
import { Store } from 'express-rate-limit';

export interface CreateAppOptions {
  trustProxyCidrs?: string[];
  createRateLimitStore?: (prefix: string) => Store;
  rateLimitStoreReady?: () => boolean;
  rateLimits?: Partial<RateLimitPolicies>;
  skipRateLimitsInTests?: boolean;
}

function causedByRateLimitStoreFailure(error: unknown): boolean {
  let current: unknown = error;
  while (current && typeof current === 'object') {
    if (current instanceof RateLimitStoreUnavailableError) return true;
    current = 'cause' in current ? current.cause : undefined;
  }
  return false;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  if (process.env.NODE_ENV === 'production' && !options.createRateLimitStore) {
    throw new Error('A shared rate-limit store is required in production');
  }
  configureProxyTrust(app, options.trustProxyCidrs);
  const limiters = createRateLimiters({
    createStore: options.createRateLimitStore,
    limits: options.rateLimits,
    skipInTest: options.skipRateLimitsInTests,
  });
  app.use(helmet());
  const allowedOrigins = parseAllowedOrigins();
  app.use(cors({ origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) callback(null, true);
    else callback(new Error('Origin is not allowed by CORS'));
  } }));
  app.use('/api', limiters.apiRateLimiter);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(process.env.NODE_ENV === 'production'
    ? morgan((tokens, req, res) => `${tokens.method(req, res)} ${req.path} ${tokens.status(req, res)} ${tokens['response-time'](req, res)} ms`)
    : morgan('dev'));

  app.get('/api/health', (_req, res) => {
    const ready = mongoose.connection.readyState === 1 && (options.rateLimitStoreReady?.() ?? true);
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ok' : 'unavailable', service: 'Okoa Jamii API', timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', createAuthRoutes(limiters.authRateLimiter));
  app.use('/api/incidents', createIncidentRoutes(limiters.incidentRateLimiter));
  app.use('/api/alerts', alertRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/audit', auditRoutes);
  app.use('/api/notifications', notificationRoutes);

  app.use(notFoundHandler);
  app.use((error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (causedByRateLimitStoreFailure(error)) {
      res.setHeader('Retry-After', '5');
      res.status(503).json({ error: 'Rate limiting is temporarily unavailable. Please retry shortly.' });
      return;
    }
    next(error);
  });
  app.use(errorHandler);

  return app;
}

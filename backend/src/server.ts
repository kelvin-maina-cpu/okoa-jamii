import 'dotenv/config';
import http from 'node:http';
import { Server } from 'socket.io';
import { connectDatabase } from './config/database.js';
import { validateRuntimeConfig } from './config/runtime.js';
import { connectSharedRateLimitStore } from './config/rateLimitStore.js';
import { autoEscalateStaleIncidents } from './services/incidentService.js';
import { attachRealtimeServer } from './services/realtimeService.js';
import mongoose from 'mongoose';

async function start(): Promise<void> {
  const config = validateRuntimeConfig();
  const sharedRateLimitStore = await connectSharedRateLimitStore(config);
  await connectDatabase();
  let escalationRunning = false;
  const escalationTimer = setInterval(async () => {
    if (escalationRunning) return;
    escalationRunning = true;
    try { await autoEscalateStaleIncidents(); }
    catch (error) { console.error('Incident escalation scheduler failed:', error instanceof Error ? error.message : error); }
    finally { escalationRunning = false; }
  }, config.escalationCheckIntervalMs);
  escalationTimer.unref();
  const { createApp } = await import('./app.js');
  const app = createApp({
    trustProxyCidrs: config.trustProxyCidrs,
    createRateLimitStore: sharedRateLimitStore?.createStore,
    rateLimitStoreReady: sharedRateLimitStore?.isReady,
  });
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: config.allowedOrigins } });
  attachRealtimeServer(io);
  server.listen(config.port, () => console.log(`Okoa Jamii API listening on port ${config.port}`));

  let shuttingDown = false;
  const shutdown = (signal: NodeJS.Signals) => {
    if (shuttingDown) return;
    shuttingDown = true;
    clearInterval(escalationTimer);
    const timeout = setTimeout(() => {
      console.error('Graceful shutdown timed out; forcing process exit.');
      process.exit(1);
    }, 10_000);
    timeout.unref();
    io.close(() => {
      void Promise.all([mongoose.disconnect(), sharedRateLimitStore?.close()]).then(() => {
        clearTimeout(timeout);
        console.log(`Okoa Jamii API shut down after ${signal}.`);
        process.exit(0);
      }).catch((error: unknown) => {
        clearTimeout(timeout);
        console.error('Database disconnect failed during shutdown:', error instanceof Error ? error.name : 'Unknown error');
        process.exit(1);
      });
    });
  };
  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}

start().catch((error) => {
  const isConfigurationError = error instanceof Error && /^(PORT|INCIDENT_ESCALATION|CORS_ORIGIN|MONGODB_URI|JWT_SECRET|OKOA_SMS_PROVIDER|RATE_LIMIT_|TRUST_PROXY_CIDRS|A real SMS provider)/.test(error.message);
  console.error('Unable to start Okoa Jamii API:', isConfigurationError ? error.message : error instanceof Error ? error.name : 'Unknown error');
  process.exit(1);
});

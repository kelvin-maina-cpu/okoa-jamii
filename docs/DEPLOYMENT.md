# Deployment and release preparation

This repository contains deployment configuration, not a live deployment. No cloud account, production database, provider credentials, or release signing credentials are included.

## Backend API (Render example)

`render.yaml` configures a Node service rooted at `backend`, builds TypeScript, starts `dist/server.js`, and probes `/api/health`. Review the plan and service settings in the chosen Render account before creating it. Configure `MONGODB_URI`, a unique random `JWT_SECRET` of at least 32 characters, comma-separated exact HTTPS dashboard origins in `CORS_ORIGIN`, and exact ingress proxy IP/CIDRs in `TRUST_PROXY_CIDRS`. Production also requires a Redis/Valkey service and its private `RATE_LIMIT_REDIS_URL`; `render.yaml` does not provision that service. Production startup refuses in-memory rate limiting and does not fall back if Redis is unavailable. Follow [Phase 12 rate limiting and proxy security](PHASE_12_RATE_LIMITING_AND_PROXY_SECURITY.md) before staging. Leave SMS set to `none` and the real-provider flag false. Do not expose database network access broadly; allow only the deployment's required network path. Apply Mongo index migrations against the intended database as an explicit release step, and back up production data before migrations.

The process refuses invalid production port/secret/database/CORS/proxy/rate-limit configuration and refuses flags that imply the unimplemented real SMS provider is active. Database server selection is bounded to ten seconds. `/api/health` returns ready only while Mongoose and the configured rate-limit store report ready.

## Dashboard (Vercel or equivalent)

Create a project using repository root `dashboard`, install/build with that package's normal scripts, and set `NEXT_PUBLIC_API_BASE_URL` to the deployed API's `/api` base URL. Set exact production origins in backend `CORS_ORIGIN`. Preview deployments need their own explicitly permitted origins if browser access is needed. This public variable is compiled into the frontend and must never contain a secret.

## Mobile web (Vercel)

Create a separate Vercel project for this repository with Root Directory `mobile`. `mobile/vercel.json` configures the static Expo web export (`npm run export`) and its `dist` output. Set `EXPO_PUBLIC_API_BASE_URL` in the Vercel project to the deployed API's HTTPS `/api` base URL, then add the exact Vercel production domain (and any custom domain) to backend `CORS_ORIGIN`. This public variable is compiled into the frontend; never put credentials or other secrets in it.

On web, authentication data and the incident-encryption key are encrypted with Web Crypto and stored in IndexedDB; native apps continue to use the OS secure store. Browser storage is not hardware-backed, and same-origin JavaScript can still use the key, so protect the deployment from script injection and keep dependencies current. Clearing browser site data can remove queued reports and their key.

## Mobile (EAS)

`mobile/eas.json` defines development, preview and production profiles. Set `EXPO_PUBLIC_API_BASE_URL` to the HTTPS API base URL in the EAS environment used for the build. Public Expo variables are bundled into the app; never put credentials there. The current identifiers (`org.okoajamii.app`) are placeholders: replace them with identifiers owned by the releasing organization before store distribution. Run `eas init` in the mobile project to associate an actual Expo project, then configure app signing, privacy disclosures, store accounts and device testing. EAS builds have not been created by this repository workflow.

## Environment variables

| Variable | Component | Production requirement |
| --- | --- | --- |
| `MONGODB_URI` | Backend | Private MongoDB connection string |
| `JWT_SECRET` | Backend | Random private secret, 32+ characters |
| `CORS_ORIGIN` | Backend | Exact comma-separated web origins; no wildcard |
| `TRUST_PROXY_CIDRS` | Backend | Exact trusted ingress proxy IPs/CIDRs; required in production |
| `RATE_LIMIT_STORE` | Backend | `redis` in production; memory only for development |
| `RATE_LIMIT_REDIS_URL` | Backend | Private Redis/Valkey connection URL; required in production |
| `PORT` | Backend | Optional, valid 1–65535; platform usually supplies it |
| `OKOA_SMS_PROVIDER` | Backend | `none`; mock only for non-production development |
| `OKOA_SMS_REAL_PROVIDER_ENABLED` | Backend | `false`; a real provider is not implemented |
| `NEXT_PUBLIC_API_BASE_URL` | Dashboard | Public API base ending in `/api` |
| `EXPO_PUBLIC_API_BASE_URL` | Mobile | Public HTTPS API base ending in `/api` |

Use the `.env.example` files for local development. Never commit `.env`, `.env.local`, production exports, or credentials. Frontend variables are public by design.

## Release checklist

- [ ] Provision/backup the production database and verify network restrictions.
- [ ] Configure secrets and exact CORS origins in deployment controls.
- [ ] Run backend migrations against the target database and verify indexes.
- [ ] Build and deploy API, then verify health and authenticated flows.
- [ ] Build/deploy dashboard and verify role restrictions with test accounts.
- [ ] Test Android/iOS permission, location, offline queue/restart, and restored-network sync on physical devices.
- [ ] Replace placeholder app identifiers and complete store/privacy/signing requirements.
- [ ] Keep SMS disabled unless a provider implementation, authorized recipients, credentials, consent and delivery verification are completed separately.
- [ ] Record rollback procedure and responsible operators before production use.

No live deployment, provider delivery, production database migration, physical-device QA, or store submission is claimed by this project documentation.

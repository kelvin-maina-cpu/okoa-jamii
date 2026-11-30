# Phase 11: Deployment Readiness

**Scope:** preparation and local verification only. No cloud resources were created, no service was deployed, and no release was published.

## 1. Current architecture

- **Backend:** Node.js, Express 5, TypeScript, Mongoose/MongoDB, REST API and Socket.IO. It connects to MongoDB before listening. SOS allows missing GPS coordinates, stores a critical-priority incident, and uses the reporter/client-generated ID pair for idempotency. SMS is not connected to a carrier.
- **Dashboard:** Next.js 16 and React. Same-origin Next route handlers act as a backend-for-frontend (BFF), holding access/refresh tokens in HttpOnly cookies and proxying authorized requests to the backend. The dashboard also opens a direct Socket.IO connection to the API using short-lived tickets. Authentication/role and permission checks must still be verified against staging accounts.
- **Mobile:** Expo SDK 54, React Native 0.81, React Navigation (not Expo Router), Expo SQLite, Expo SecureStore, Expo Crypto, and AES-256-GCM via `@noble/ciphers`. The encrypted local queue is persisted before synchronization; GPS is optional for SOS.
- **Deployment files:** `render.yaml` describes a backend service only. Dashboard deployment is separate. `mobile/eas.json` contains development, preview, and production profiles. These files do not prove that any provider account, database, domain, EAS project, or signing credential exists.

## 2. Backend preparation and verified changes

The backend now validates `PORT`, MongoDB URI scheme, minimum JWT secret length, escalation timing, and production CORS origins before connecting. Production origins must be explicit HTTPS origins without a wildcard, path, credentials, query, or fragment. Production SMS is constrained to `none` until a carrier provider is actually implemented. CORS origin parsing is shared by REST and Socket.IO.

The API health endpoint returns `503` when Mongoose is not connected and `200` while connected. Graceful `SIGTERM`/`SIGINT` handling closes Socket.IO/HTTP, clears the escalation timer, disconnects MongoDB, and has a ten-second forced-exit bound. Production request logs omit query strings, which can contain search terms. Generic startup/DB errors log their class rather than potentially sensitive connection details; configuration errors retain actionable messages.

MongoDB connection uses a ten-second server selection timeout. Production database provisioning, TLS/network access, backup/restore, index migrations, and reconnect behavior against a real MongoDB cluster have not been tested here.

## 3. Dashboard readiness

`NEXT_PUBLIC_API_BASE_URL` is required for production builds. It must be an absolute API URL ending in `/api`, without embedded credentials, query, or fragment. Production rejects HTTP and local development hosts, including localhost and loopback. Set this variable in the dashboard provider's build environment to the actual HTTPS API base URL; do not use the example host from this report.

The BFF sends server-to-server API requests, so those calls do not depend on browser CORS. Direct browser Socket.IO connections do: set backend `CORS_ORIGIN` to the exact HTTPS dashboard origin(s), with no trailing slash/path. The session cookies remain HttpOnly and Secure in production; `SameSite=Lax` is used because dashboard mutations go through same-origin BFF routes.

The dashboard production build passed locally using a non-secret placeholder API URL. It did not contact a backend. The build reported that Next inferred the workspace root as the parent `C:\Users\kelvin maina` because it found multiple lockfiles; this warning did not fail the build. Review the hosting provider's monorepo root and install/build commands before configuring a real project.

## 4. Mobile production configuration

`EXPO_PUBLIC_API_BASE_URL` is required for non-development bundles and must be an HTTPS absolute API base ending in `/api`, with no credentials/query/fragment or localhost/loopback host. Expo public variables are embedded in the client bundle and must never contain secrets. Set the actual API URL in the intended EAS build environment.

The app config includes `expo-sqlite`, `expo-secure-store`, and `expo-location` plugins. The location permission prompt explains that GPS augments reports; locationless SOS remains supported. No mobile push-notification library or OS notification permission is configured; push notification delivery is not implemented. The Android package and iOS bundle ID are both currently `org.okoajamii.app`. Confirm the releasing organization owns this identifier before store distribution; it was not changed in Phase 11.

`mobile/eas.json` has a `preview` profile with internal distribution and no development-client requirement, suitable in principle for a native test build. EAS CLI 18.7.0 is installed, but `eas config --platform android --profile preview` stopped because an Expo account is required (`eas login`) or an `EXPO_TOKEN` must be provided. Project linkage and signing credentials could therefore not be verified. Once authorized and linked, the build command is:

```powershell
cd mobile
eas build --platform android --profile preview
```

No EAS native build was run. The `npm run mobile:export` script is `expo export --platform web`; its success does not build an APK/AAB or exercise Android SecureStore/SQLite.

## 5. Required environment variables

Never commit `.env` files or place secrets in dashboard/mobile public variables. Use each deployment provider's secret/environment controls. `.env.example` files contain local placeholders and are not production values.

| Variable | Component | Production use |
|---|---|---|
| `NODE_ENV` | Backend | Set to `production`. |
| `PORT` | Backend | Optional; platform-provided port or integer 1–65535. |
| `MONGODB_URI` | Backend | Required private `mongodb://` or `mongodb+srv://` URI; use least-privilege credentials, TLS, restricted network access, and backups. |
| `JWT_SECRET` | Backend | Required random private value, at least 32 characters. Generate through the platform secret manager; never use the example string. |
| `CORS_ORIGIN` | Backend | Required comma-separated exact dashboard HTTPS origins, e.g. `https://dashboard.example.org`; no `*`, path, or localhost. |
| `TRUST_PROXY_CIDRS` | Backend | Required in production; comma-separated literal IPs/CIDRs for the actual ingress proxies. Do not use `true` or a hop count. |
| `RATE_LIMIT_STORE` | Backend | `redis` in production; local development may use `memory`. Production startup refuses memory fallback. |
| `RATE_LIMIT_REDIS_URL` | Backend | Private Redis/Valkey `redis://` or `rediss://` URL, supplied through hosting secrets. |
| `INCIDENT_ESCALATION_AFTER_MINUTES` | Backend | Positive integer; defaults to `30`. Confirm operational policy before use. |
| `INCIDENT_ESCALATION_CHECK_INTERVAL_MS` | Backend | Integer >= 15000; defaults to `60000`. |
| `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL` | Backend | Optional token lifetime settings; defaults are `15m` and `7d`. Review policy before release. |
| `OKOA_SMS_PROVIDER` | Backend | Keep `none`; no carrier provider is implemented. |
| `OKOA_SMS_REAL_PROVIDER_ENABLED` | Backend | Keep `false`; no real carrier send path is available. |
| `NEXT_PUBLIC_API_BASE_URL` | Dashboard | Public HTTPS backend API base ending in `/api`, set at dashboard build time. |
| `EXPO_PUBLIC_API_BASE_URL` | Mobile | Public HTTPS backend API base ending in `/api`, set in the EAS build environment. |

The repository's `render.yaml` marks `MONGODB_URI`, `CORS_ORIGIN`, `TRUST_PROXY_CIDRS`, and `RATE_LIMIT_REDIS_URL` as externally supplied and asks Render to generate `JWT_SECRET`. It requests Redis-backed limiting and pins SMS disabled, but does not provision a Redis/Valkey service or configure an account. The example values shown above are documentation-only placeholders, not deployable endpoints or credentials.

## 6. Build and startup commands

From the repository root, after installing dependencies:

```powershell
npm run backend:build
npm --prefix backend start
npm run dashboard:build
npm --prefix dashboard start
npm run mobile:export
```

Or, for the backend deployment template, Render runs `npm ci && npm run build` from `backend/`, then `npm start`; it probes `/api/health`. Configure the dashboard provider's root directory as `dashboard` and use its package build/start commands. A dashboard's actual hosting mode should match the Next.js runtime needs for BFF routes and middleware; a static-only export is insufficient. EAS native Android preview command and requirements are in section 4.

## 7. Security and operational considerations

- Keep CORS allowlists exact and limited to dashboard production/approved preview origins. Browser CORS is not API authentication; all protected routes still need bearer authorization and backend role checks.
- MongoDB needs TLS, restricted network rules, unique non-production and production databases, backups/restore drills, and indexes/migrations applied in a planned maintenance step.
- Use HTTPS for dashboard/mobile API traffic and production origins. Protect signing credentials and `JWT_SECRET` in provider secret stores; rotate only with a planned session impact.
- Mobile encrypted queue keys are device SecureStore data. A database restore without its original key is unreadable. Do not reset app data or auto-create a replacement key when encrypted records exist. Device backup/key-loss behavior remains unverified.
- SQLite payload encryption does not encrypt evidence files stored outside the queue, data in memory while unlocked, or an actively compromised device. Define backup, device-lock, retention, and incident-response policies.
- There is no real SMS carrier provider, dispatch integration, push notification channel, or binary evidence upload. A server-accepted SOS does not mean responders were contacted.
- Production application logs omit query strings after this phase. Still review provider-level access logs, crash reporting, audit data, retention, and access controls before using personal data.
- Phase 12 configures Redis/Valkey shared rate limits for production and exact `TRUST_PROXY_CIDRS` trust; production refuses to start without both. Neither the shared store nor hosting proxy CIDRs are provisioned/verified here. Confirm actual ingress source addresses and that clients cannot bypass the proxy before setting the allowlist. Local memory mode is development-only and resets with process restart.
- Graceful shutdown and the health endpoint are covered by code/tests, but deployment-platform signal delivery, connection draining, autoscaling, and live Mongo failure/recovery behavior need staging verification.

## 8. Manual integration procedure

Use staging services, dedicated synthetic accounts, and synthetic report content. Record build IDs and timestamps. Do not use an actual emergency to test this prototype.

1. Provision a staging MongoDB database with TLS, restricted access, backups, and required indexes. Start the backend with production-like environment validation and confirm `/api/health` returns 200 only after DB connection.
2. Configure a staging dashboard HTTPS origin in backend `CORS_ORIGIN`, then build the dashboard with its staging `NEXT_PUBLIC_API_BASE_URL`. Verify login, HttpOnly/Secure/Lax cookies, role restrictions, list/detail views, and logout.
3. Build/install an EAS Android preview app with `EXPO_PUBLIC_API_BASE_URL` pointing to staging. Verify native SecureStore/SQLite initialization on the physical Android device before any real-user rollout.
4. Online SOS: submit synthetic SOS, confirm generated `clientGeneratedId`, backend critical priority, returned server ID, and dashboard visibility. Retry the same ID and confirm the backend returns the original incident without a duplicate.
5. Locationless SOS: deny location permission; repeat with system location disabled. Confirm the SOS is created and persisted without coordinates. Verify backend accepts it and keeps critical priority.
6. Offline SOS: disable network, submit a synthetic SOS, force-stop/relaunch, confirm encrypted local payload and pending state, restore network, and verify sync uses the original ID and marks synced only after backend confirmation.
7. Failure cases: backend unavailable, SecureStore inaccessible, missing encryption key with encrypted queue, tampered ciphertext in a disposable build/database, and interrupted migration. Confirm data remains preserved, user-facing errors are understandable, no replacement key is generated, and no report is falsely marked synced.
8. Inspect logs and provider dashboards for query terms, report contents, GPS, contacts, tokens, or encryption keys. Verify dashboard polling/realtime recovery after a backend restart.
9. Send `SIGTERM` to a staging backend instance and verify request draining, socket closure, Mongo disconnect, platform restart, and healthy readiness after restart.

This is a procedure only. It has not been run end-to-end against live services in this workspace.

## 9. Verification status

| Check | Result |
|---|---|
| Backend tests | PASS: 11 files, 64 tests (Phase 10: 10 files, 53 tests) |
| Backend TypeScript production build | PASS |
| Mobile offline queue/sync/SOS tests | PASS: 3 files, 31 tests (unchanged from Phase 10) |
| Mobile TypeScript check | PASS |
| Dashboard ESLint | PASS |
| Dashboard TypeScript check | PASS |
| Dashboard production build | PASS with `NEXT_PUBLIC_API_BASE_URL=https://api.example.com/api` placeholder; no API contacted |
| Expo export | PASS: web bundle only |
| `git diff --check` | PASS; Git printed line-ending normalization notices |
| EAS resolved config/native build | NOT VERIFIED: EAS config command requires Expo account authentication; no native build run |
| Live MongoDB/dashboard/mobile integration | NOT TESTED |
| Physical Android checks | NOT TESTED; no attached device/ADB access |
| Deployment/publish | NOT PERFORMED |

The dashboard build printed a non-fatal Next.js warning that multiple lockfiles caused it to infer the workspace root as `C:\Users\kelvin maina`, plus a stale `baseline-browser-mapping` advisory. Review the monorepo root setting with the dashboard hosting provider. No dependency update was made for that advisory.

## 10. Outstanding external access and deployment checklist

- [ ] Expo account login or authorized `EXPO_TOKEN`; confirm EAS project linkage and Android signing configuration.
- [ ] Organization-owned final Android/iOS identifiers and applicable store accounts/privacy declarations.
- [ ] Production MongoDB account/cluster, private URI, database user, network access, backup/restore policy, and index migration plan.
- [ ] Backend hosting account/domain and secret configuration; configure `MONGODB_URI`, random `JWT_SECRET`, HTTPS CORS origins, and platform port.
- [ ] Dashboard hosting account/domain; select a Next.js-compatible runtime and configure actual public backend API URL.
- [ ] EAS build environment with actual HTTPS API URL; create native preview build and complete physical-device tests (encryption, key loss, app restart, offline queue, no-GPS SOS, reconnect, duplicate prevention).
- [ ] Staging integration run across backend, MongoDB, dashboard, and Android; verify role permissions, realtime, health/restart, and log privacy.
- [ ] Operational ownership, monitoring/alerts, retention, rollback, and incident-response procedures.
- [ ] Keep SMS disabled unless an actual provider implementation is separately authorized, built, credentialed, and delivery-verified. No deployment approval is implied by this checklist.

**Readiness assessment:** The codebase is better prepared and local quality checks pass, but it is not verified or ready for a production deployment. External provisioning, staging integration, EAS authentication/native build, physical-device Phase 9/10 tests, and operational decisions remain. Stop at Phase 11; no deployment, commit, or push was performed.

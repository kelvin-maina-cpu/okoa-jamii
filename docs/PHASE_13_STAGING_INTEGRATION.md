# Phase 13: Staging Environment Integration and End-to-End Verification

**Scope:** prerequisite inspection and local automated verification. No staging service was available/configured, no deployment was performed, and no production data or credentials were used.

## Staging architecture and configured services

The code and repository templates are prepared for a backend using MongoDB plus Redis/Valkey, a separately hosted Next.js dashboard, and an Expo Android app. The backend production configuration requires exact CORS origins, explicit trusted ingress proxy IP/CIDRs, and a shared Redis/Valkey rate-limit store. The `render.yaml` file is a template: it leaves MongoDB URI, CORS origins, proxy CIDRs, and Redis URL externally supplied; it does not provision a database, Redis service, or staging app. The dashboard and mobile build variables are examples only.

No real staging services were configured or reached during this phase:

| Prerequisite | Availability / evidence |
|---|---|
| Staging MongoDB | Unavailable here. `MONGODB_URI` is unset; only the local example URI exists in `.env.example`. |
| Private Redis/Valkey | Unavailable here. `RATE_LIMIT_REDIS_URL` is unset. |
| Backend hosting account/service | Not configured or verified. No staging URL or account evidence is present. |
| Dashboard hosting account/service | Not configured or verified. No staging URL is configured. |
| Staging domain names | Unavailable; `CORS_ORIGIN`, `NEXT_PUBLIC_API_BASE_URL`, and `EXPO_PUBLIC_API_BASE_URL` are unset. |
| Trusted proxy CIDRs | Unavailable; `TRUST_PROXY_CIDRS` is unset. No proxy range was inferred or invented. |
| Expo/EAS authentication | Unavailable. `EXPO_TOKEN` is unset; read-only `eas whoami` reported `Not logged in`. `mobile/app.json` has no EAS project ID/linkage. |
| Android device/emulator | Not available through this workspace. `adb` is unavailable; no physical-device/emulator run is claimed. |

Environment values were checked for presence only; secret values were not printed. No external services are configured by the environment files, which are examples.

## Backend configuration and security verification

The local backend validates production MongoDB URI scheme, JWT length, exact HTTPS CORS origins, `TRUST_PROXY_CIDRS`, and production `RATE_LIMIT_STORE=redis` plus a `redis://` or `rediss://` URL. Runtime configuration tests cover rejection of missing/invalid proxy CIDRs, production memory-store configuration, and missing/invalid Redis URLs. Server startup connects to the shared rate-limit store before opening the listener; tests verify a failed connection refuses startup rather than falling back. Proxy tests verify forwarded-header spoofing is ignored from untrusted sources and that the configured proxy path selects the client address.

These are configuration/unit/in-process tests only. MongoDB and Redis were not contacted. Graceful shutdown, request-log privacy, health behavior, and store recovery were not exercised against a hosted runtime. Health endpoint tests use a mocked Mongo connection; store readiness/failure is also simulated. No live recovery-after-outage result is available.

## Distributed Redis rate-limit verification

**Not verified against real Redis/Valkey or two independent backend processes.** The adapter's connect, command-failure, close, and no-fallback behavior is tested with a mocked Redis client. Process-local memory reset behavior is tested. There is no claim that cross-process quotas were verified for an actual staging service. That check requires a real shared store URL and two backend processes configured with the same private store.

## Dashboard integration

Dashboard lint, TypeScript, and production build pass locally. The production build used `https://api.example.com/api` as a placeholder and contacted no backend. No CORS, login/session, incident retrieval/status update, health, database-outage, or realtime integration test against staging could be performed. A real HTTPS staging API URL and allowed dashboard origin are required.

## SOS workflow results

Automated mobile tests cover GPS capture, location permission denial, GPS timeout/unavailable behavior, locationless offline SOS queuing, local-first persistence ordering, retained records after backend 503 and HTTP 429, stable client-generated IDs, duplicate SOS confirmation, serialization of concurrent sync triggers, and retry after connectivity is restored. These tests use mocked services and do not prove native SQLite/SecureStore persistence on Android.

| Scenario | Verification level / result |
|---|---|
| Online SOS with GPS | Automated payload preparation and mocked sync only; not staging. |
| Online SOS without GPS | Locationless payload and SOS route rate-limit behavior automated; not staging. |
| Offline SOS creation | Automated sync/queue behavior; not a real device. |
| Restart with queued SOS | Queue logic includes interrupted-sync recovery tests; no native process restart tested. |
| Reconnect and sync | Automated network-restored event test; no staging service. |
| Duplicate submission | Automated idempotent response handling; no live backend/database. |
| Backend outage | Mocked HTTP 503 verifies pending report is retained. |
| Redis outage | Mocked Redis connection/command errors verify fail-closed behavior; no live outage/recovery. |
| HTTP 429 during sync | Automated test verifies pending report remains available and is not marked synced/deleted. |
| Encryption key unavailable | Phase 10 fault-injection/local coverage only; no Android SecureStore/device key-loss run in this phase. |

No queued report was deliberately deleted. No actual emergency report was submitted.

## Android verification

The Expo app config contains the existing SQLite, SecureStore, and location plugins, and keeps the existing `org.okoajamii.app` Android package. The EAS preview profile is present, but there is no Expo login, EAS project link, staging API URL, or available ADB target. No native Android development/preview build was started. The successful Expo export is a web bundle and is not evidence of Android build or persistence behavior.

To continue after access is provisioned: authenticate an authorized Expo account, associate/confirm the EAS project, configure the staging `EXPO_PUBLIC_API_BASE_URL`, run `eas build --platform android --profile preview` from `mobile`, install that native artifact on a physical device or emulator, and follow the device workflow in `PHASE_10_ANDROID_TESTING.md` with synthetic reports.

## Automated/local verification results

| Check | Result |
|---|---|
| Backend tests | PASS: 14 files, 81 tests |
| Backend TypeScript build | PASS |
| Mobile tests | PASS: 3 files, 32 tests |
| Mobile TypeScript | PASS |
| Dashboard lint | PASS |
| Dashboard TypeScript | PASS |
| Dashboard production build | PASS using placeholder API URL; no backend contacted |
| Expo export | PASS: web bundle only, not a native Android build |
| `git diff --check` | PASS; Git reported LF-to-CRLF working-copy notices |

The backend test command emitted a non-fatal Vitest/Vite config-loader warning. The dashboard build emitted a non-fatal Next.js workspace-root warning because a parent lockfile was detected and an outdated `baseline-browser-mapping` advisory. Dashboard build and EAS CLI first hit sandbox path access restrictions; the dashboard build passed with the requested elevated filesystem access, and read-only EAS identity check then reported `Not logged in`.

## Remaining blockers and security observations

- Provide a staging MongoDB database/URI and private Redis/Valkey service/URL through secret management.
- Provide backend/dashboard staging accounts and HTTPS domains, exact CORS origins, and actual ingress proxy CIDRs; verify no direct untrusted route bypasses the proxy.
- Authenticate EAS, link the intended project, set the staging mobile API URL, and provide signing/build configuration.
- Attach a physical Android device or emulator with ADB available for native install, restart, encryption, SecureStore/SQLite, offline, and location-permission checks.
- Run live shared-quota tests across two backend processes, Redis outage/recovery, dashboard integration, and full synthetic SOS journey after staging is available.
- Keep production rate limits Redis-backed; never copy development memory mode into production. Keep secrets out of logs, docs, and mobile/dashboard public variables.

No staging or production deployment, commit, or push was performed. This report records local readiness and blockers, not staging integration success.

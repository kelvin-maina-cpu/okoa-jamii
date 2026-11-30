# Phase 12: Rate Limiting, Proxy Security and Staging Verification Preparation

**Scope:** code hardening and local verification only. No cloud services were provisioned, no staging deployment was made, and no credentials were added.

## Current behavior

The API applies independent per-client-IP limits: general API 600 requests per 15 minutes, authentication 30 per 15 minutes, and incident/SOS 60 per 15 minutes. A limit response is HTTP 429 with `Retry-After` and standard rate-limit headers. Incident creation retains its existing client-generated idempotency behavior; the mobile queue retains a report after HTTP 429 for a later retry.

Express only trusts forwarded client-IP headers from addresses explicitly listed in `TRUST_PROXY_CIDRS`. In production, that setting must be a comma-separated list of literal IP addresses/CIDRs, derived from the actual hosting ingress topology. A boolean `true`, hop count, invalid address, or missing production value is rejected. Ensure the service cannot be reached through an untrusted bypass route.

Production uses a shared Redis/Valkey store. `RATE_LIMIT_STORE=redis` and `RATE_LIMIT_REDIS_URL` are required; Redis connection happens before the API begins listening. Startup or runtime store failures fail closed (startup refusal or generic retryable HTTP 503), with no silent memory-store fallback. Local development can use the default process-local memory store; its limits reset on restart and are not shared across processes. Shared stores are necessary when instances must enforce common quotas, as described in the [express-rate-limit store documentation](https://github.com/express-rate-limit/express-rate-limit/blob/main/docs/reference/stores.mdx).

## Configuration and hosting requirements

- Set `TRUST_PROXY_CIDRS` only after confirming the source addresses of the actual proxy that connects to the service. Forwarded headers are not trustworthy merely because they exist; see [Express proxy guidance](https://expressjs.com/guide/behind-proxies/).
- Provision Redis/Valkey in the same private network/region as the API where supported, then set `RATE_LIMIT_STORE=redis` and its private `RATE_LIMIT_REDIS_URL` in the backend secret manager. The adapter supports Redis-compatible stores ([rate-limit-redis](https://www.npmjs.com/package/rate-limit-redis)); Render documents its Redis/Valkey-compatible [Key Value service](https://render.com/docs/key-value).
- `render.yaml` requests Redis mode and leaves the URL and trusted proxy CIDRs as externally supplied values. It does not create a data service, choose CIDRs, or claim that a hosting account is configured.
- Health reports the rate-limit-store readiness along with MongoDB connectivity. Protect Redis credentials and avoid including them in logs or public/mobile environment variables.

## Local verification

Automated coverage exercises production config rejection for missing/invalid proxy CIDRs and memory-store configuration; rejection of spoofed forwarded IP headers when no proxy is trusted; use of forwarding data from a trusted proxy; independent client-IP quotas and 429 headers; memory-store reset behavior; Redis startup and command failures; fail-closed behavior without fallback; auth/SOS route throttling; and mobile retention of a queued incident after a 429.

The Redis adapter is tested with a mocked client. There is no live Redis/Valkey instance or multi-process integration environment in this workspace, so cross-instance sharing and the selected host's network behavior remain staging checks. Exact ingress proxy CIDRs also remain unknown and must be verified in the hosting environment.

## Staging verification procedure

Use synthetic accounts and reports. Never use an actual emergency for testing.

1. Provision a private staging Redis/Valkey service and staging MongoDB. Set `RATE_LIMIT_STORE=redis`, `RATE_LIMIT_REDIS_URL`, `TRUST_PROXY_CIDRS`, and the other required backend settings through provider secrets.
2. Confirm the documented CIDRs match the API's actual incoming proxy addresses. Confirm direct public access cannot bypass the trusted proxy.
3. Start the API and verify `/api/health` is ready only after MongoDB and Redis are ready.
4. From one client IP, exceed each configured API/auth/incident limit and verify 429 plus `Retry-After`. From another IP, verify that client's quota is independent. Verify forwarded-header spoofing from an untrusted source does not change the effective client IP.
5. Restart one API process and verify the shared counters remain effective. If practical, send requests through two API instances and confirm both share the quota.
6. Temporarily make Redis unavailable in a staging-only environment. Confirm startup fails without listening, and a runtime store error returns generic 503 rather than falling back to in-memory limits.
7. Queue an offline mobile SOS, restore connectivity, and cause a server-side 429. Confirm the report remains pending. Retry after the window and verify one server incident exists for its stable client-generated ID.
8. Restore normal service and record provider logs, build IDs, timestamps, and results without recording credentials or report contents.

## Verification results

Phase 12 local verification completed:

| Check | Result |
|---|---|
| Backend tests | PASS: 14 files, 81 tests (Phase 11 baseline: 11 files, 64 tests) |
| Backend TypeScript build | PASS |
| Mobile tests | PASS: 3 files, 32 tests (Phase 11 baseline: 3 files, 31 tests) |
| Mobile TypeScript | PASS |
| Dashboard lint | PASS |
| Dashboard TypeScript | PASS |
| Dashboard production build | PASS with placeholder `NEXT_PUBLIC_API_BASE_URL=https://api.example.com/api`; no API contacted |
| Expo export | PASS: web bundle only; this is not a native Android build |
| `git diff --check` | PASS; Git emitted existing LF-to-CRLF working-copy notices |

The dashboard build first hit a sandbox path permission error, then passed when rerun with the required elevated filesystem access. The dashboard build reported a non-fatal workspace-root warning because a parent lockfile exists, and an outdated `baseline-browser-mapping` advisory. Backend test output also showed a non-fatal Vitest/Vite native config-loader warning. These checks do not replace staging verification. No deployment, external account access, or production configuration was performed.

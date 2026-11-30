# Phase 7 demo guide

## Before presenting

1. Use a dedicated development database and synthetic accounts/reports only.
2. Start MongoDB, set backend variables from `backend/.env.example`, and keep a private JWT secret. Add the local dashboard and Expo origins to `CORS_ORIGIN`.
3. Configure `NEXT_PUBLIC_API_BASE_URL` and `EXPO_PUBLIC_API_BASE_URL` for the actual development API. For a physical phone, use a reachable LAN or HTTPS address; `localhost` on the phone means the phone itself.
4. Start backend, dashboard and Expo using the root scripts. Confirm `GET /api/health`, sign in with an account created through the app or seed utility, and verify the dashboard can load authorized data.

## Suggested walkthrough

1. Show citizen sign-in and explain that this prototype is not a monitored emergency dispatch service.
2. Submit a report with a category, description and permitted location. Show its server-confirmed reference and history.
3. Queue an SOS and explain the hold-to-activate and cancel behavior. Only say “received by server” when the backend response confirms it.
4. With a development device/emulator, disable network before submitting. Show the locally queued state; restore network and show synchronization only after the backend confirms the incident. Do not call the local queue delivered.
5. Show the authorized admin incident queue, status history, audit view and analytics. Explain sparse or empty charts as data-dependent.
6. Demonstrate the mock SMS record only as a simulated log entry. No SMS, push notification, evidence upload, responder dispatch, or real-world emergency monitoring is provided by this prototype.

## Verification notes

Automated tests in this repository use mocked model/provider behavior. They do not prove a live MongoDB deployment, physical-device permission behavior, real SMS delivery, or EAS store readiness. Capture these as pending manual checks when those services/devices are available.

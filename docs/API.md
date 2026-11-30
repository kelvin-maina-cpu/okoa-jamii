# API overview

All routes are under `/api`. Protected routes require a bearer access token; the dashboard uses its same-origin BFF and HttpOnly session cookies. Error responses use `{ "error": { "code", "message", "details?" } }`.

| Area | Routes | Access |
| --- | --- | --- |
| Health | `GET /health` | Public; returns ready only while the API is connected to MongoDB |
| Authentication | `POST /auth/register`, `/login`, `/refresh`, `/logout`; `GET /auth/me` | Public or authenticated according to operation |
| Incidents | `POST /incidents`, `POST /incidents/sos`, `GET /incidents/my-incidents`, `GET /incidents/:id` | Citizen creation/history; role-authorized details and response actions |
| Community alerts | `GET/POST /alerts`, `PATCH /alerts/:id` | Public listing; authorized management |
| Analytics | `GET /analytics/incidents` | Analytics permission |
| Audit | `GET /audit` | Audit-log permission |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read` | Authenticated owner |

Incident creation accepts `incidentType`, `description`, `latitude`, `longitude`, `timestamp`, `clientGeneratedId`, and optional evidence metadata. SOS uses the same fields at `/incidents/sos`; its priority is critical. Client IDs provide idempotency for retry safety. Evidence is metadata only; no binary evidence upload endpoint exists. SMS records and mock-provider outcomes do not imply delivery or dispatch. See route validators and `docs/INCIDENT_RESPONSE.md` for exact role/status rules and response schemas.

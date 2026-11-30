# Phase 9: Device Security Testing and SOS Reliability

**Status:** source review and automated checks completed; physical Android verification remains outstanding. No deployment, commit, or push was performed.

## Test environment

- Workspace: Windows, Node.js 20.19.4, npm dependencies already installed.
- Android device: none detected. `adb` is not installed/available in this environment; no emulator or Android development build was available.
- Backend integration tests use the repository's test setup and mocks. They do not contact a production backend.
- No live online/offline server lifecycle was run.

## Verification results

### Automated tests

| Check | Result |
|---|---|
| Mobile queue, sync, and SOS unit tests | PASS: 3 files, 26 tests |
| Mobile TypeScript (`npm run mobile:typecheck`) | PASS |
| Backend tests (`npm run backend:test`) | PASS: 10 files, 53 tests |
| Backend TypeScript build (`npm run backend:build`) | PASS |
| Configured Expo web export (`npm run mobile:export`) | PASS |
| Expo Android JavaScript bundle export (`expo export --platform android`) | PASS: Android bundle generated |
| `git diff --check` | PASS; only Git line-ending notices |

The initial sandboxed Android export failed with Windows `EPERM` resolving the user profile path. Retrying with approved elevated execution completed successfully. Exporting the Android JavaScript bundle does not build/install the native app and is not device verification.

### Encryption and key storage

Source review found AES-256-GCM from `@noble/ciphers`, 32-byte key material and 12-byte nonces from `expo-crypto`, and the key stored through Expo SecureStore with `WHEN_UNLOCKED_THIS_DEVICE_ONLY`. The key is not in SQLite or source constants. Ciphertext is authenticated against stable row metadata as associated data. Database payload, description, incident type, and coordinates are encrypted/cleared for the active incident queue schema.

Automated queue tests passed for encrypted-at-rest shape, decrypting after repository module reload, unavailable SecureStore during plaintext migration, missing key with encrypted rows, wrong key, preservation after key failures, and resuming a legacy queue migration. Sync/queue test doubles validate retry retention and only marking synced after server-confirmation metadata is provided.

| Scenario | Result |
|---|---|
| A. Normal encrypt/decrypt round trip | PASS in mocked SQLite repository tests |
| B. Missing key with encrypted records | PASS in test: no replacement key; record retained |
| C. Incorrect key | PASS in test: authentication fails; record retained |
| D. Corrupted ciphertext/tampered tag | NOT directly tested |
| E. SecureStore inaccessible | PARTIAL: write failure during migration tested; read/access failure on Android hardware not tested |
| F. Restart with encrypted queue | PASS via module reload simulation; real process restart not tested |
| G. Legacy plaintext migration | PASS via mocked legacy queue migration |
| H. Migration interrupted mid-run | NOT directly tested; restart/resume behavior is inferred from source structure, not verified under fault injection |

SecureStore/Android Keystore initialization, native cryptographic behavior, and actual SQLite durability have not been verified on hardware. Expo SecureStore Android backup/restore behavior and device key loss also remain unverified. Restoring an encrypted SQLite database without its original SecureStore key is expected to leave records unreadable; the application does not provide key escrow or automatic key replacement.

### SOS, offline queue, and synchronization

Automated tests cover permission denial, GPS timeout, disabled/unavailable location, locationless SOS persistence, original client ID retention, offline queueing, failed-server retention/retry, network-restored triggers, idempotent duplicate responses, serialized sync worker behavior, and locationless backend SOS creation with critical priority. Backend incident tests also cover duplicate client IDs and critical priority.

These are test-double and backend test results, not proof of a live server round trip. No UI action was performed on an Android device. In source, SOS obtains a generated client ID before location capture; location capture is bounded at 15 seconds for GPS acquisition, and exceptions are converted to an SOS payload without coordinates. The local row is inserted before sync. Backend SOS validation makes location optional and the service sets priority to `critical`.

| Lifecycle scenario | Result |
|---|---|
| Online SOS and live server ID | NOT TESTED against a running backend; sync logic covered with mocks |
| Offline SOS survives real app restart | NOT TESTED on device; simulated repository reopen covered |
| Restore connectivity and sync original client ID | PASS in sync unit test with mocks; live reconnection NOT TESTED |
| Backend outage retains row and later retry | PASS in sync unit test with mocks; real outage/recovery NOT TESTED |
| Locationless SOS stored and server accepts it | PASS in unit/backend tests; physical permission-denial flow NOT TESTED |
| Repeated submission does not create duplicates | PASS in backend idempotency tests and client duplicate-response test; no live database test |

### Privacy and logging review

The reviewed mobile sync code maps network failures to generic messages and does not intentionally log report payloads, coordinates, tokens, keys, or ciphertext. The backend Morgan request logger records request metadata; no report body logging was found. Several backend catch blocks log an error's `.message`, and the server uses normal operational logging. No direct incident description, GPS value, emergency contact, key, or authentication token logging was found in the inspected report/SOS paths. This was static source inspection only: device logs, crash reporting configuration, production log sinks, and runtime redaction were not exercised.

## Known limitations and defects

- No implementation defect was established by the available checks, so no application code was changed.
- Ciphertext tampering, mid-migration process interruption, SecureStore read failure, and real database restart durability lack direct automated fault-injection coverage.
- Hardware behavior, backup/restore, and actual Android permission/GPS flows are unverified.
- The configured mobile export script exports web. Android bundle export was run separately and does not produce an installable native artifact.
- Evidence files are outside the SQLite payload encryption boundary; the encryption document describes this scope and remaining platform risks.
- Application-level encryption cannot protect a compromised/rooted runtime or plaintext while the app is unlocked.

## Manual Android test plan (not performed)

Run on a named, supported physical Android device with USB debugging and an installed native development/release-candidate build. Record device model, Android version, build identifier, date, and results. Use only synthetic reports and a non-production test backend.

1. Install/launch the build; sign into a test account. Confirm SecureStore/database initialize without errors.
2. Submit an online synthetic SOS. Confirm the backend creates one critical incident and returns the same client-generated ID; confirm a server incident ID is retained locally.
3. Disable all network connectivity. Submit a synthetic SOS, force-stop/reopen the app, and verify the report is readable and pending. Inspect a copied test database only through an approved forensic workflow and confirm sensitive payload fields are ciphertext, not plaintext.
4. Restore connectivity and trigger sync. Confirm the existing client-generated ID is sent, one server record exists, and the local state changes to synced only after the server acknowledgement. Trigger sync again and confirm no duplicate.
5. With a separate test install/account, deny location permission and submit SOS. Repeat with device location services off and with GPS unavailable/timeout. Confirm each SOS is stored; when online, confirm server receipt without coordinates and critical priority.
6. Simulate backend unavailability while offline/online. Confirm reports remain queued across force-stop and retry successfully after service restoration.
7. In a disposable test install, tamper with ciphertext and separately remove/replace the SecureStore key while encrypted rows exist. Verify app surfaces a generic recovery error, preserves the database row, and does not create a new key or mark the report synced. Do not perform these destructive manipulations against real user data.
8. Seed a disposable pre-encryption database and test migration. Repeat with process termination/fault injection between row updates; restart and verify every original record remains recoverable. Test backup restore both with and without the original device key.
9. Inspect Android logcat, app/crash logs, and backend logs during all flows for report text, coordinates, evidence references, contact details, tokens, and key material.

## Recommended actions before deployment preparation

1. Complete the manual Android device plan above and attach device/build details and evidence.
2. Add direct automated tests for tampered ciphertext, SecureStore read exceptions, and interrupted migration recovery.
3. Verify Android backup exclusion/key compatibility and document the supported restore procedure on actual devices.
4. Review production crash-reporting and logging destinations for payload/token redaction.
5. Run the online/offline/idempotency scenarios against a dedicated staging backend with durable storage.

**Deployment readiness assessment:** not ready for deployment preparation approval yet. Automated checks and source review are encouraging, but the requested hardware encryption, real restart, key-loss, and live connectivity checks remain unverified. This report stops at Phase 9; deployment has not been started.

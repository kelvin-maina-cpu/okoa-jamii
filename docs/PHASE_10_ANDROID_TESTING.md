# Phase 10: Android Security and Offline SOS Test Guide

## Build profile and prerequisites

The project uses Expo SDK 54 and already has `expo-sqlite`, `expo-secure-store`, and the `expo-location` config plugin in `mobile/app.json`. The Android application identifier remains `org.okoajamii.app`. `mobile/eas.json` defines an internal `preview` profile (`distribution: internal`) suitable for installing a native Android test build with the native SecureStore and SQLite modules.

From `mobile/`, after signing into the project’s Expo/EAS account and confirming the Android application is linked to the intended EAS project, create the test build with:

```powershell
eas build --platform android --profile preview
```

Download and install the generated APK from the EAS build page. If EAS produces an Android App Bundle rather than an APK, use the EAS-provided installation route or build output appropriate for internal distribution. The preview profile is not configured as a development client; `expo-dev-client` is not currently a dependency and is not needed for this standalone preview test.

EAS CLI 18.7.0 is present. An attempt to resolve its config stopped because the CLI requires an Expo user account (`eas login`) or an `EXPO_TOKEN`. No authenticated account, project linkage, or signing credentials were available to this session. No EAS cloud build or native APK/AAB build was started or claimed as successful. The earlier Android JavaScript bundle export is not a native application build.

Use a dedicated test account and non-production backend. Record the phone model, Android version, build URL/build ID, app version, backend environment, and tester/date. Avoid real incident or personal data.

## Physical Android procedure

### Install and initialize

1. Sign into EAS in the project environment, verify the linked Expo project and Android application identifier, and run the preview build command above. Obtain the installable output from EAS.
2. Install the test build on the target physical Android device. Launch it and sign into a dedicated test citizen account. Verify the app opens and the local SQLite queue and SecureStore initialize. Record any permission prompts or native errors.
3. For useful diagnostics, enable USB debugging and capture `adb logcat` during the tests. Inspect logs only for accidental sensitive values; do not dump key material or real report payloads.

### Online SOS

4. With internet available and location permission granted, submit a clearly synthetic SOS. Confirm the backend contains one critical-priority incident and that its client-generated ID matches the app submission. Confirm the local report is readable and shows a server ID/synced state only after server acknowledgement.

### Offline persistence and encryption

5. Enable airplane mode (or disable Wi-Fi and mobile data). Submit a second synthetic SOS. Confirm the result says it is saved/pending rather than received by the server.
6. Force-stop the app using Android App Info or `adb shell am force-stop org.okoajamii.app`, then relaunch and sign in if prompted. Confirm the offline report is still visible, its description is readable in the app, and it remains pending.
7. On a debug/test build and with an approved inspection method, inspect a copy of the app SQLite database. Confirm the incident payload is an `ojenc:v1:` ciphertext envelope and sensitive description/category/coordinates are not present in plaintext columns. Do not copy or expose the SecureStore key. Avoid attempting to extract protected app data from a production device.

### Reconnect and duplicate prevention

8. Restore connectivity and trigger the app’s normal sync (or reopen/foreground the app). Confirm the same client-generated ID reaches the backend, the report changes to synced only after acknowledgement, and the server incident ID is retained locally.
9. Trigger synchronization again and relaunch the app. Confirm the backend still has exactly one incident for that reporter/client-generated ID and the app retains the original server ID.
10. Repeat one offline submission with the backend unavailable, restore the backend, and verify the local row remains queued through the outage and later synchronizes without creating a second incident.

### Locationless SOS and key-unavailable behavior

11. In Android App Info, deny Okoa Jamii location permission (and disable device location services for a separate run). Submit an SOS. Confirm activation and local save continue without coordinates. When online, confirm the backend accepts the locationless SOS with critical priority and the app retains its generated client ID. If simulating a GPS timeout, use a test location provider or an environment with unavailable GPS; do not wait indefinitely.
12. Only in a disposable test install/database, simulate a missing or inaccessible encryption key while encrypted reports exist. Confirm the app presents a generic storage/recovery error, does not silently create a replacement key, does not show an empty queue as if no reports existed, does not delete/overwrite the encrypted rows, and does not mark a report synced. Restore the original test key/database after the check where possible. Never run key-loss manipulation against real user reports.
13. In a separate disposable pre-encryption database, interrupt migration after at least one row has been encrypted. Restart the app and confirm migration retries, already-encrypted reports remain readable with the original key, plaintext reports are migrated, and the schema version advances only after completion. Preserve copies of the test database before injecting failures.

## Automated coverage versus hardware checks

| Verification | Automated status | Hardware requirement |
|---|---|---|
| Authenticated encryption rejects modified ciphertext | covered by unit fault injection | Repeat on the installed Android build to verify native runtime integration |
| Wrong/missing key and SecureStore read/write failures preserve rows | covered by mocked repository tests | Android Keystore/SecureStore behavior and device key loss remain to verify |
| Interrupted and mixed-record migration | covered by mocked SQLite fault injection/retry tests | Confirm actual SQLite transaction/durability behavior on device |
| SOS permission denial, timeout, no location, critical backend priority | covered across mobile/backend tests | Exercise Android permission dialog, location settings, and GPS behavior |
| Offline queue retention, retry, stable client ID, duplicate response | covered with mocked sync/backend tests | Confirm airplane mode, real process restart, staging service reconnection, and server uniqueness |
| Expo Android bundle generation | completed as JavaScript export | Does not install or exercise native modules |
| EAS preview native build | not run; account access required | EAS account/project linkage and Android signing configuration required |

## Results log

Fill this section after running the device procedure:

- Device model / Android version:
- App version / EAS build ID:
- Backend environment:
- Online SOS:
- Offline persistence after force-stop:
- Encrypted SQLite inspection:
- Reconnect and duplicate prevention:
- Permission denied / location disabled:
- Missing-key recovery:
- Migration interruption and retry:
- Log privacy review:
- Tester and date:
- Issues / evidence references:

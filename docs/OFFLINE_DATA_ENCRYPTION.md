# Offline incident data encryption

## What is encrypted

The mobile app encrypts each serialized incident payload with AES-256-GCM before writing it to SQLite. The ciphertext envelope contains a format version, a fresh 12-byte nonce, and authenticated ciphertext/tag. Payload includes category, description, GPS coordinates or manual location, occurrence time, and evidence metadata/local URI references. The existing report ID and idempotency key are preserved.

The SQLite columns left available for queue operation are `local_id`, `client_generated_id`, `reporter_id`, `endpoint`, `created_at`, `sync_status`, `retry_count`, `last_attempt_at`, `server_incident_id`, and a bounded, generic `error_message`. `incident_type` is set to `__encrypted__`, `description` is blank, and latitude/longitude are NULL; the actual values are only in ciphertext. These metadata can reveal report existence, timing, account association, retry activity, and whether an item is an incident or SOS. Evidence file contents are not copied into SQLite and are not uploaded by this feature.

## Cryptography and key storage

- AES-256-GCM comes from `@noble/ciphers`; Expo Crypto supplies 32-byte key material and unique 12-byte nonces from platform cryptographic randomness.
- The 256-bit key is stored only in Expo SecureStore, with iOS `WHEN_UNLOCKED_THIS_DEVICE_ONLY` accessibility. It is not stored in SQLite, source code, logs, API payloads, or environment variables.
- Encryption authenticates stable local queue identifiers as associated data. Ciphertext tampering, wrong keys, or metadata substitution fails closed.
- The key identifier and ciphertext envelope are versioned. Key rotation is not automatic. A future rotation must read/decrypt and re-encrypt each record transactionally with a new versioned key, retaining the old key until all rows verify.

## Migration and recovery

Schema version 4 encrypts existing version 3 records in place. It writes one authenticated encrypted payload, then clears plaintext description/category/coordinates in the same SQLite transaction. The version advances only after all incident rows and the legacy `pending_incidents` recovery rows have been encrypted and authenticated. Secure delete, WAL checkpoint, and VACUUM are requested after conversion to remove freed plaintext fragments. If a process stops mid-migration, the database remains at the old version and the next initialization recognizes and validates already encrypted rows, then resumes the remaining rows. It never deletes a row as a migration fallback.

If SecureStore is unavailable, encryption fails, an encrypted row fails authentication, or the key is missing, queue reads/sync stop and My Reports displays an error. The app does not create a replacement key when encrypted rows exist, because that would make them permanently unreadable. Existing rows are left untouched. If the original key is permanently lost, authenticated ciphertext cannot be recovered; preserve the app data and restore the original device/key or contact the project operator. Do not clear app storage to troubleshoot.

On a clean install with no reports or key, the first encrypted insert creates and stores the key before writing ciphertext. On reinstall, behavior depends on platform storage: Android app data and its Keystore-backed SecureStore entry are normally removed together; iOS Keychain entries can outlive app removal while the app database is removed. A database restored to another device without its corresponding device key remains encrypted but inaccessible. Backup/restore behavior should be tested on supported devices before release; no cloud key escrow is implemented.

## Sync and runtime

Repository reads decrypt records in memory before returning the original payload to retry and sync services. Existing client-generated IDs, retry state, and pending records remain intact. Authentication tokens continue to use their existing SecureStore keys. Encryption/key errors are surfaced to the report UI; plaintext report contents, GPS, keys, and ciphertext are not intentionally logged.

This is application-level field encryption, not whole-device or SQLCipher encryption. It protects database contents at rest when copied from storage, but does not protect a rooted/jailbroken device, a compromised runtime, memory while the app is unlocked, content actively displayed to the user, screenshots, OS-level backups that include both database and key, or evidence files stored separately by the operating system. Access controls, device lock, backup policy, and privacy review remain necessary.

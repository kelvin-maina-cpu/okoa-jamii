import { beforeEach, describe, expect, it, vi } from 'vitest';

const syncMocks = vi.hoisted(() => ({
  online: true,
  createIncident: vi.fn(),
  createSos: vi.fn(),
  getServerIncident: vi.fn(),
}));

const fake = vi.hoisted(() => {
  type Row = Record<string, any>;
  const rows = new Map<string, Row>();
  const secureItems = new Map<string, string>();
  const legacyPlaintext = JSON.stringify({ incidentType: 'other', description: 'Legacy saved SOS', location: { latitude: 1, longitude: 2 }, occurredAt: '2026-11-25T10:00:00.000Z', clientGeneratedId: 'legacy-client-001' });
  let version = 0;
  let hasLegacy = false;
  let failSecureStoreWrite = false;
  let failSecureStoreRead = false;
  let failNonceAfter: number | null = null;
  let randomSeed = 1;
  const legacyRows = [{
    local_id: 'legacy-client-001', endpoint: 'sos',
    payload: legacyPlaintext,
    created_at: '2026-11-25T10:00:00.000Z', sync_state: 'pending', attempt_count: 2, last_error: null,
  }];
  const columns = new Set(['local_id', 'client_generated_id', 'incident_type', 'description', 'latitude', 'longitude', 'created_at', 'sync_status', 'retry_count', 'last_attempt_at', 'server_incident_id', 'error_message', 'endpoint', 'payload']);
  const db = {
    execSync(sql: string) {
      const setVersion = sql.match(/PRAGMA user_version = (\d+)/);
      if (setVersion) version = Number(setVersion[1]);
      const added = sql.match(/ALTER TABLE incidents ADD COLUMN ([a-z_]+)/);
      if (added) columns.add(added[1]);
    },
    getFirstSync(sql: string, values: unknown[] = []) {
      if (sql.includes('PRAGMA user_version')) return { user_version: version };
      if (sql.includes('sqlite_master')) return hasLegacy ? { name: 'pending_incidents' } : null;
      if (sql.includes('COUNT(*)')) return { count: [...rows.values()].filter((row) => row.reporter_id == null && row.sync_status !== 'synced').length };
      if (sql.includes('WHERE local_id =')) return rows.get(String(values[0])) ?? null;
      if (sql.includes('WHERE client_generated_id =')) return [...rows.values()].find((row) => row.client_generated_id === values[0] && row.reporter_id === values[1]) ?? null;
      return null;
    },
    getAllSync(sql: string, values: unknown[] = []) {
      if (sql.includes('PRAGMA table_info')) return [...columns].map((name) => ({ name }));
      if (sql.includes('pending_incidents')) return legacyRows;
      const selected = [...rows.values()].filter((row) => {
        if (sql.includes('reporter_id = ? AND sync_status')) return row.reporter_id === values[0] && ['pending_sync', 'failed'].includes(row.sync_status);
        if (sql.includes('reporter_id = ?')) return row.reporter_id === values[0];
        return true;
      });
      return selected.sort((a, b) => a.created_at.localeCompare(b.created_at));
    },
    runSync(sql: string, values: unknown[] = []) {
      if (sql.includes('UPDATE pending_incidents SET payload')) {
        const row = legacyRows.find((item) => item.local_id === values[1]);
        if (!row) return { changes: 0 };
        row.payload = String(values[0]);
        return { changes: 1 };
      }
      if (sql.includes('UPDATE incidents SET incident_type') && values.length === 2) {
        const row = rows.get(String(values[1]));
        if (!row) return { changes: 0 };
        Object.assign(row, { incident_type: '__encrypted__', description: '', latitude: null, longitude: null, payload: values[0] });
        return { changes: 1 };
      }
      if (sql.includes('INSERT OR IGNORE INTO incidents')) {
        const legacy = values.length === 12;
        const [local_id, client_generated_id, incident_type, description, latitude, longitude, created_at] = values;
        const endpoint = legacy ? values[10] : values[7];
        const payload = legacy ? values[11] : values[8];
        const reporter_id = legacy ? null : values[9];
        const sync_status = legacy ? values[7] : 'pending_sync';
        const retry_count = legacy ? values[8] : 0;
        const error_message = legacy ? values[9] : null;
        if (rows.has(String(local_id))) return { changes: 0 };
        rows.set(String(local_id), { local_id, client_generated_id, incident_type, description, latitude, longitude, created_at, endpoint, payload, reporter_id, sync_status, retry_count, last_attempt_at: null, server_incident_id: null, error_message });
        return { changes: 1 };
      }
      const local_id = String(values.at(-1));
      const row = rows.get(local_id);
      if (sql.includes("SET sync_status = 'syncing'")) {
        if (!row || !['pending_sync', 'failed'].includes(row.sync_status)) return { changes: 0 };
        row.sync_status = 'syncing'; row.retry_count += 1; row.last_attempt_at = values[0]; row.error_message = null;
        return { changes: 1 };
      }
      if (sql.includes("SET sync_status = 'synced'")) { if (!row || row.sync_status !== 'syncing') return { changes: 0 }; row.sync_status = 'synced'; row.server_incident_id = values[0]; row.error_message = null; return { changes: 1 }; }
      if (sql.includes("SET sync_status = 'pending_sync', error_message")) { if (!row) return { changes: 0 }; row.sync_status = 'pending_sync'; row.error_message = values[0]; return { changes: 1 }; }
      if (sql.includes("SET sync_status = 'failed'")) { if (!row) return { changes: 0 }; row.sync_status = 'failed'; row.error_message = values[0]; return { changes: 1 }; }
      if (sql.includes("SET sync_status = 'pending_sync' WHERE sync_status")) { for (const item of rows.values()) if (item.sync_status === 'syncing') item.sync_status = 'pending_sync'; return { changes: 1 }; }
      if (sql.includes('DELETE FROM incidents')) { if (row?.sync_status !== 'synced') return { changes: 0 }; rows.delete(local_id); return { changes: 1 }; }
      if (sql.includes('UPDATE incidents SET incident_type')) {
        const [endpoint, payload, clientId, ownerId] = values;
        const found = [...rows.values()].find((item) => item.client_generated_id === clientId && item.reporter_id === ownerId && ['pending_sync', 'failed'].includes(item.sync_status));
        if (!found) return { changes: 0 };
        Object.assign(found, { incident_type: '__encrypted__', description: '', latitude: null, longitude: null, endpoint, payload });
        return { changes: 1 };
      }
      return { changes: 0 };
    },
    withTransactionSync(task: () => void) { task(); },
  };
  return {
    db, rows, columns, secureItems, legacyRows,
    getVersion: () => version,
    enableLegacy: () => { hasLegacy = true; },
    addLegacy: (id: string, description: string) => {
      legacyRows.push({
        local_id: id, endpoint: 'sos',
        payload: JSON.stringify({ incidentType: 'other', description, occurredAt: '2026-11-25T10:00:00.000Z', clientGeneratedId: id }),
        created_at: '2026-11-25T10:00:00.000Z', sync_state: 'pending', attempt_count: 0, last_error: null,
      });
    },
    addPlaintextIncident: (id: string, itemPayload: typeof payload) => {
      rows.set(id, {
        local_id: id, client_generated_id: itemPayload.clientGeneratedId, reporter_id: 'user-a', endpoint: 'sos',
        incident_type: itemPayload.incidentType, description: itemPayload.description,
        latitude: itemPayload.location?.latitude ?? null, longitude: itemPayload.location?.longitude ?? null,
        created_at: itemPayload.occurredAt, sync_status: 'pending_sync', retry_count: 0,
        last_attempt_at: null, server_incident_id: null, error_message: null,
        payload: JSON.stringify(itemPayload),
      });
    },
    setVersion: (value: number) => { version = value; },
    failSecureStoreWrites: (value: boolean) => { failSecureStoreWrite = value; },
    failSecureStoreReads: (value: boolean) => { failSecureStoreRead = value; },
    shouldFailSecureStoreRead: () => failSecureStoreRead,
    failNonceAfterSuccessfulCalls: (value: number | null) => { failNonceAfter = value; },
    shouldFailSecureStoreWrite: () => failSecureStoreWrite,
    randomBytes: (length: number) => {
      if (length === 12 && failNonceAfter !== null) {
        if (failNonceAfter === 0) { failNonceAfter = null; throw new Error('Injected random source failure'); }
        failNonceAfter -= 1;
      }
      return Uint8Array.from({ length }, () => { const value = randomSeed++ % 256; return value; });
    },
    reset: () => {
      rows.clear(); secureItems.clear(); version = 0; hasLegacy = false;
      failSecureStoreWrite = false; failSecureStoreRead = false; failNonceAfter = null; randomSeed = 1;
      legacyRows.splice(1); legacyRows[0].payload = legacyPlaintext; columns.delete('reporter_id');
    },
  };
});

vi.mock('expo-sqlite', () => ({ openDatabaseSync: () => fake.db }));
vi.mock('expo-crypto', () => ({ getRandomBytesAsync: async (length: number) => fake.randomBytes(length) }));
vi.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: async (key: string) => {
    if (fake.shouldFailSecureStoreRead()) throw new Error('SecureStore temporarily unavailable');
    return fake.secureItems.get(key) ?? null;
  },
  setItemAsync: async (key: string, value: string) => {
    if (fake.shouldFailSecureStoreWrite()) throw new Error('SecureStore unavailable');
    fake.secureItems.set(key, value);
  },
}));
vi.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: syncMocks.online, isInternetReachable: syncMocks.online }),
  addNetworkStateListener: () => ({ remove: vi.fn() }),
}));
vi.mock('react-native', () => ({
  AppState: { addEventListener: () => ({ remove: vi.fn() }) },
  Platform: { OS: 'ios' },
}));
vi.mock('./incidentApi', () => ({
  createIncident: syncMocks.createIncident,
  createSos: syncMocks.createSos,
  getIncident: syncMocks.getServerIncident,
}));

const payload = {
  incidentType: 'other' as const,
  description: 'Test incident at the market',
  location: { latitude: -1.2, longitude: 36.8 },
  occurredAt: '2026-11-25T10:00:00.000Z',
  clientGeneratedId: 'client-generated-test-01',
};

async function repository() {
  return import('./incidentQueue.js');
}

describe('offline incident SQLite repository', () => {
  beforeEach(() => {
    fake.reset(); vi.resetModules(); vi.clearAllMocks(); syncMocks.online = true;
    syncMocks.createIncident.mockResolvedValue({ incident: { id: 'server-incident-1', clientGeneratedId: payload.clientGeneratedId }, duplicate: false });
    syncMocks.createSos.mockResolvedValue({ incident: { id: 'server-sos-1', clientGeneratedId: payload.clientGeneratedId }, duplicate: false });
    syncMocks.getServerIncident.mockResolvedValue({ incident: { id: 'server-sos-1' } });
  });

  it('initializes the latest schema once and survives repository module reloads', async () => {
    let repo = await repository();
    await repo.initializeIncidentDatabase();
    expect(fake.getVersion()).toBe(4);
    const saved = await repo.enqueueIncident('incident', payload, 'user-a');
    const stored = fake.rows.get(saved.localId)!;
    expect(stored.payload).toMatch(/^ojenc:v1:/);
    expect(stored.payload).not.toContain(payload.description);
    expect(stored.description).toBe('');
    expect(stored.incident_type).toBe('__encrypted__');
    expect(stored.latitude).toBeNull();
    expect(stored.longitude).toBeNull();
    vi.resetModules();
    repo = await repository();
    expect(await repo.listIncidents('user-a')).toHaveLength(1);
    expect((await repo.listIncidents('user-a'))[0].payload.clientGeneratedId).toBe(payload.clientGeneratedId);
  });

  it('retains a locationless queued SOS after the repository is reopened', async () => {
    const { location: _location, ...payloadWithoutGps } = payload;
    let repo = await repository();
    await repo.initializeIncidentDatabase();
    const saved = await repo.enqueueIncident('sos', payloadWithoutGps, 'user-a');
    expect(saved.payload).not.toHaveProperty('location');
    vi.resetModules();
    repo = await repository();
    expect(await repo.getIncident(saved.localId)).toMatchObject({
      endpoint: 'sos', syncStatus: 'pending_sync', reporterId: 'user-a',
      payload: { clientGeneratedId: payload.clientGeneratedId },
    });
    expect(fake.rows.get(saved.localId)?.payload).toMatch(/^ojenc:v1:/);
    expect(fake.rows.get(saved.localId)?.latitude).toBeNull();
    expect(fake.rows.get(saved.localId)?.longitude).toBeNull();
  });

  it('migrates the legacy queue without removing its source rows', async () => {
    fake.enableLegacy();
    const repo = await repository();
    await repo.initializeIncidentDatabase();
    expect(fake.getVersion()).toBe(4);
    expect(fake.columns.has('reporter_id')).toBe(true);
    expect(fake.rows.size).toBe(1);
    expect((await repo.getIncident('legacy-client-001'))?.payload.description).toBe('Legacy saved SOS');
    expect(fake.legacyRows[0].payload).toMatch(/^ojenc:v1:/);
    expect(await repo.countUnownedLegacyIncidents()).toBe(1);
    expect(await repo.listSyncCandidates('user-a')).toHaveLength(0);
  });

  it('leaves existing plaintext reports intact when secure key setup fails during migration', async () => {
    fake.enableLegacy();
    fake.failSecureStoreWrites(true);
    const repo = await repository();
    await expect(repo.listIncidents()).rejects.toThrow('secure report encryption key could not be accessed');
    expect(fake.rows.has('legacy-client-001')).toBe(true);
    expect(fake.rows.get('legacy-client-001')?.payload).toContain('Legacy saved SOS');
    expect(fake.legacyRows[0].payload).toContain('Legacy saved SOS');
    expect(fake.getVersion()).toBe(3);
  });

  it('does not create a replacement key when encrypted reports exist but the key is missing', async () => {
    const firstRepo = await repository();
    const saved = await firstRepo.enqueueIncident('sos', payload, 'user-a');
    const encryptedBefore = fake.rows.get(saved.localId)?.payload;
    fake.secureItems.clear();
    vi.resetModules();
    const repo = await repository();
    await expect(repo.getIncident(saved.localId)).rejects.toThrow('key for encrypted reports is unavailable');
    expect(fake.secureItems.size).toBe(0);
    expect(fake.rows.get(saved.localId)?.payload).toBe(encryptedBefore);
  });

  it('rejects ciphertext authenticated with a different key without deleting the report', async () => {
    const firstRepo = await repository();
    const saved = await firstRepo.enqueueIncident('incident', payload, 'user-a');
    const encryptedBefore = fake.rows.get(saved.localId)?.payload;
    const keyName = 'okoa_jamii_incident_encryption_key_v1';
    fake.secureItems.set(keyName, '00'.repeat(32));
    vi.resetModules();
    const repo = await repository();
    await expect(repo.listIncidents('user-a')).rejects.toThrow('could not be authenticated');
    expect(fake.rows.get(saved.localId)?.payload).toBe(encryptedBefore);
  });

  it('rejects tampered ciphertext without changing or deleting the stored value', async () => {
    const firstRepo = await repository();
    const saved = await firstRepo.enqueueIncident('incident', payload, 'user-a');
    const row = fake.rows.get(saved.localId)!;
    const originalCiphertext = String(row.payload);
    const lastChar = originalCiphertext.at(-1)!;
    const tamperedCiphertext = `${originalCiphertext.slice(0, -1)}${lastChar === '0' ? '1' : '0'}`;
    row.payload = tamperedCiphertext;
    vi.resetModules();
    const repo = await repository();
    await expect(repo.getIncident(saved.localId)).rejects.toThrow('could not be authenticated');
    expect(fake.rows.get(saved.localId)?.payload).toBe(tamperedCiphertext);
    expect(fake.rows.has(saved.localId)).toBe(true);
  });

  it('does not replace the key or alter encrypted reports when SecureStore reads fail', async () => {
    const firstRepo = await repository();
    const saved = await firstRepo.enqueueIncident('sos', payload, 'user-a');
    const encryptedBefore = fake.rows.get(saved.localId)?.payload;
    const keyBefore = fake.secureItems.get('okoa_jamii_incident_encryption_key_v1');
    fake.failSecureStoreReads(true);
    vi.resetModules();
    const repo = await repository();
    await expect(repo.listIncidents('user-a')).rejects.toThrow('secure report encryption key could not be accessed');
    expect(fake.rows.get(saved.localId)?.payload).toBe(encryptedBefore);
    expect(fake.secureItems.get('okoa_jamii_incident_encryption_key_v1')).toBe(keyBefore);
    expect(fake.secureItems.size).toBe(1);
  });

  it('resumes a partially completed legacy migration without re-encrypting completed rows', async () => {
    fake.enableLegacy();
    fake.addLegacy('legacy-client-002', 'Second legacy SOS');
    fake.failNonceAfterSuccessfulCalls(1);
    let repo = await repository();
    await expect(repo.initializeIncidentDatabase()).rejects.toThrow('Report encryption failed');
    expect(fake.getVersion()).toBe(3);
    expect(fake.rows.get('legacy-client-001')?.payload).toMatch(/^ojenc:v1:/);
    const firstCiphertext = fake.rows.get('legacy-client-001')?.payload;
    expect(fake.rows.get('legacy-client-002')?.payload).toContain('Second legacy SOS');
    expect(fake.legacyRows.map((row) => row.payload)).toEqual(expect.arrayContaining([
      expect.stringContaining('Legacy saved SOS'), expect.stringContaining('Second legacy SOS'),
    ]));

    vi.resetModules();
    repo = await repository();
    await repo.initializeIncidentDatabase();
    expect(fake.getVersion()).toBe(4);
    expect(fake.rows.get('legacy-client-001')?.payload).toBe(firstCiphertext);
    expect(await repo.getIncident('legacy-client-001')).toMatchObject({ payload: { description: 'Legacy saved SOS' } });
    expect(await repo.getIncident('legacy-client-002')).toMatchObject({ payload: { description: 'Second legacy SOS' } });
    expect(fake.legacyRows.every((row) => row.payload.startsWith('ojenc:v1:'))).toBe(true);
  });

  it('migrates a mixed plaintext and encrypted incident database while preserving both reports', async () => {
    const firstRepo = await repository();
    const encrypted = await firstRepo.enqueueIncident('sos', payload, 'user-a');
    const encryptedBefore = fake.rows.get(encrypted.localId)?.payload;
    const secondPayload = { ...payload, description: 'Legacy mixed database report', clientGeneratedId: 'legacy-mixed-client-02' };
    fake.addPlaintextIncident('user-a:legacy-mixed-client-02', secondPayload);
    fake.setVersion(3);

    vi.resetModules();
    const repo = await repository();
    await repo.initializeIncidentDatabase();
    expect(fake.getVersion()).toBe(4);
    expect(fake.rows.get(encrypted.localId)?.payload).toBe(encryptedBefore);
    expect(fake.rows.get('user-a:legacy-mixed-client-02')?.payload).toMatch(/^ojenc:v1:/);
    const migrated = await repo.listIncidents('user-a');
    expect(migrated).toHaveLength(2);
    expect(migrated.find((item) => item.payload.clientGeneratedId === payload.clientGeneratedId)?.payload.description).toBe(payload.description);
    expect(migrated.find((item) => item.payload.clientGeneratedId === secondPayload.clientGeneratedId)?.payload.description).toBe(secondPayload.description);
  });

  it('surfaces SOS encryption failures before synchronization is attempted', async () => {
    fake.failSecureStoreWrites(true);
    const { submitIncidentLocallyFirst } = await import('./incidentSync.js');
    await expect(submitIncidentLocallyFirst('sos', payload, 'access-token', 'user-a'))
      .rejects.toThrow('secure report encryption key could not be accessed');
    expect(fake.rows.size).toBe(0);
    expect(syncMocks.createSos).not.toHaveBeenCalled();
  });

  it('does not insert or lose a report when encryption setup fails', async () => {
    fake.failSecureStoreWrites(true);
    const repo = await repository();
    await expect(repo.enqueueIncident('sos', payload, 'user-a')).rejects.toThrow('secure report encryption key could not be accessed');
    expect(fake.rows.size).toBe(0);
  });

  it('keeps idempotent local inserts scoped to the owning citizen', async () => {
    const repo = await repository();
    const first = await repo.enqueueIncident('incident', payload, 'user-a');
    const repeated = await repo.enqueueIncident('incident', payload, 'user-a');
    const otherOwner = await repo.enqueueIncident('incident', payload, 'user-b');
    expect(first.localId).toBe(repeated.localId);
    expect(otherOwner.localId).not.toBe(first.localId);
    expect(await repo.listIncidents('user-a')).toHaveLength(1);
    expect(await repo.listIncidents('user-b')).toHaveLength(1);
  });

  it('records retry attempts and stores server confirmation without deleting the local row', async () => {
    const repo = await repository();
    const item = await repo.enqueueIncident('sos', payload, 'user-a');
    expect(await repo.markIncidentAttemptStarted(item.localId)).toBe(true);
    await repo.markIncidentSynced(item.localId, 'server-incident-42');
    const saved = await repo.getIncident(item.localId);
    expect(saved).toMatchObject({ syncStatus: 'synced', retryCount: 1, serverIncidentId: 'server-incident-42' });
    expect(await repo.listIncidents('user-a')).toHaveLength(1);
  });

  it('retains the original client id across retries and never loses a failed request', async () => {
    const repo = await repository();
    const item = await repo.enqueueIncident('sos', payload, 'user-a');
    await repo.markIncidentAttemptStarted(item.localId);
    await repo.markIncidentPending(item.localId, 'Server temporarily unavailable');
    const retry = (await repo.listSyncCandidates('user-a'))[0];
    expect(retry.payload.clientGeneratedId).toBe(payload.clientGeneratedId);
    expect(await repo.markIncidentAttemptStarted(item.localId)).toBe(true);
    await repo.markIncidentPending(item.localId, 'Network request failed');
    expect(await repo.getIncident(item.localId)).toMatchObject({ syncStatus: 'pending_sync', retryCount: 2 });
  });

  it('decrypts the original payload for offline synchronization without changing its idempotency key', async () => {
    const repo = await repository();
    const item = await repo.enqueueIncident('sos', { ...payload, location: undefined }, 'user-a');
    const candidate = (await repo.listSyncCandidates('user-a'))[0];
    expect(candidate.endpoint).toBe('sos');
    expect(candidate.payload).toMatchObject({ clientGeneratedId: payload.clientGeneratedId, description: payload.description });
    expect(candidate.payload).not.toHaveProperty('location');
    expect(item.payload.clientGeneratedId).toBe(payload.clientGeneratedId);
  });

  it('synchronizes a decrypted locationless SOS and saves only server confirmation metadata', async () => {
    const { location: _location, ...payloadWithoutGps } = payload;
    const repo = await repository();
    const saved = await repo.enqueueIncident('sos', payloadWithoutGps, 'user-a');
    const { syncQueuedIncidents } = await import('./incidentSync.js');
    const summary = await syncQueuedIncidents('access-token', 'user-a');
    expect(syncMocks.createSos).toHaveBeenCalledWith(payloadWithoutGps, 'access-token');
    expect(summary.synced).toBe(1);
    expect(await repo.getIncident(saved.localId)).toMatchObject({
      syncStatus: 'synced', serverIncidentId: 'server-sos-1',
      payload: { clientGeneratedId: payload.clientGeneratedId },
    });
    expect(fake.rows.get(saved.localId)?.payload).toMatch(/^ojenc:v1:/);
  });

  it('prevents deleting any report before server confirmation', async () => {
    const repo = await repository();
    const item = await repo.enqueueIncident('incident', payload, 'user-a');
    await expect(repo.deleteIncident(item.localId)).rejects.toThrow('Unsynchronized incidents cannot be deleted');
    expect(await repo.getIncident(item.localId)).not.toBeNull();
  });

  it('allows deletion only after the server id has been saved', async () => {
    const repo = await repository();
    const item = await repo.enqueueIncident('incident', payload, 'user-a');
    await repo.markIncidentAttemptStarted(item.localId);
    await repo.markIncidentSynced(item.localId, 'server-incident-43');
    await expect(repo.deleteIncident(item.localId)).resolves.toBeUndefined();
    expect(await repo.getIncident(item.localId)).toBeNull();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';

vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn(),
  setItemAsync: vi.fn(),
  deleteItemAsync: vi.fn(),
}));

const DATABASE_NAME = 'okoa-jamii-secure-storage';

function readStoredValue(key: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const openRequest = indexedDB.open(DATABASE_NAME, 1);
    openRequest.onerror = () => reject(openRequest.error);
    openRequest.onsuccess = () => {
      const request = openRequest.result.transaction('values').objectStore('values').get(key);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    };
  });
}

describe('browser secure storage', () => {
  beforeEach(() => {
    vi.resetModules();
    Object.defineProperty(globalThis, 'indexedDB', {
      configurable: true,
      value: new IDBFactory(),
    });
  });

  it('encrypts values and restores them after the service is reloaded', async () => {
    const storage = await import('./secureStorage');
    await storage.setItemAsync('auth-token', 'private-token-value');

    const stored = await readStoredValue('auth-token');
    expect(JSON.stringify(stored)).not.toContain('private-token-value');

    vi.resetModules();
    const reloadedStorage = await import('./secureStorage');
    await expect(reloadedStorage.getItemAsync('auth-token')).resolves.toBe('private-token-value');
  });

  it('keeps concurrent first writes readable under the same persisted key', async () => {
    const storage = await import('./secureStorage');
    await Promise.all([
      storage.setItemAsync('report-key', 'encrypted-report-key'),
      storage.setItemAsync('auth-token', 'private-token-value'),
    ]);

    await expect(storage.getItemAsync('report-key')).resolves.toBe('encrypted-report-key');
    await expect(storage.getItemAsync('auth-token')).resolves.toBe('private-token-value');
  });

  it('rejects ciphertext copied to a different storage key', async () => {
    const storage = await import('./secureStorage');
    await storage.setItemAsync('first-key', 'value');
    const stored = await readStoredValue('first-key');
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DATABASE_NAME, 1);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('values', 'readwrite');
      transaction.objectStore('values').put(stored, 'different-key');
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });

    await expect(storage.getItemAsync('different-key')).rejects.toThrow();
  });

  it('deletes only the requested value', async () => {
    const storage = await import('./secureStorage');
    await storage.setItemAsync('keep', 'kept');
    await storage.setItemAsync('remove', 'removed');
    await storage.deleteItemAsync('remove');

    await expect(storage.getItemAsync('keep')).resolves.toBe('kept');
    await expect(storage.getItemAsync('remove')).resolves.toBeNull();
  });
});

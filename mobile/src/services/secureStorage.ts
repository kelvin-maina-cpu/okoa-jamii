import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const DATABASE_NAME = 'okoa-jamii-secure-storage';
const DATABASE_VERSION = 1;
const KEY_STORE = 'keys';
const VALUE_STORE = 'values';
const MASTER_KEY_ID = 'browser-master-key-v1';
const IV_LENGTH = 12;

interface EncryptedValue {
  iv: number[];
  ciphertext: number[];
}

let databasePromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('Persistent browser storage is unavailable.'));
  }
  if (databasePromise) return databasePromise;

  const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
  const opened = new Promise<IDBDatabase>((resolve, reject) => {
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(KEY_STORE)) database.createObjectStore(KEY_STORE);
      if (!database.objectStoreNames.contains(VALUE_STORE)) database.createObjectStore(VALUE_STORE);
    };
    request.onsuccess = () => {
      request.result.onversionchange = () => {
        request.result.close();
        databasePromise = null;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error ?? new Error('Could not open persistent browser storage.'));
    request.onblocked = () => reject(new Error('Browser storage upgrade is blocked by another open tab.'));
  });
  databasePromise = opened.catch((error: unknown) => {
    databasePromise = null;
    throw error;
  });
  return databasePromise;
}

function readRecord<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  return openDatabase().then((database) => new Promise<T | undefined>((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readonly');
    const request = transaction.objectStore(storeName).get(key) as IDBRequest<T | undefined>;
    let value: T | undefined;
    request.onsuccess = () => { value = request.result; };
    request.onerror = () => reject(request.error ?? new Error('Could not read persistent browser storage.'));
    transaction.oncomplete = () => resolve(value);
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not read persistent browser storage.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Browser storage read was aborted.'));
  }));
}

function writeRecord(storeName: string, key: IDBValidKey, value: unknown): Promise<void> {
  return openDatabase().then((database) => new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readwrite');
    transaction.objectStore(storeName).put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not write persistent browser storage.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Browser storage write was aborted.'));
  }));
}

function removeRecord(storeName: string, key: IDBValidKey): Promise<void> {
  return openDatabase().then((database) => new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(storeName, 'readwrite');
    transaction.objectStore(storeName).delete(key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not delete persistent browser storage.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Browser storage delete was aborted.'));
  }));
}

function getWebCrypto(): Crypto {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto is unavailable. Use a current browser over HTTPS.');
  }
  return globalThis.crypto;
}

async function getMasterKey(): Promise<CryptoKey> {
  const existing = await readRecord<CryptoKey>(KEY_STORE, MASTER_KEY_ID);
  if (existing) return existing;

  const candidate = await getWebCrypto().subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  const database = await openDatabase();

  return new Promise<CryptoKey>((resolve, reject) => {
    const transaction = database.transaction(KEY_STORE, 'readwrite');
    const store = transaction.objectStore(KEY_STORE);
    const request = store.get(MASTER_KEY_ID) as IDBRequest<CryptoKey | undefined>;
    let selected: CryptoKey | undefined;
    request.onsuccess = () => {
      selected = request.result ?? candidate;
      if (!request.result) store.add(candidate, MASTER_KEY_ID);
    };
    request.onerror = () => reject(request.error ?? new Error('Could not access the browser encryption key.'));
    transaction.oncomplete = () => {
      if (selected) resolve(selected);
      else reject(new Error('Browser encryption key was not saved.'));
    };
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save the browser encryption key.'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Browser encryption key storage was aborted.'));
  });
}

export async function getItemAsync(key: string, options?: SecureStore.SecureStoreOptions): Promise<string | null> {
  if (Platform.OS !== 'web') return SecureStore.getItemAsync(key, options);

  const encrypted = await readRecord<EncryptedValue>(VALUE_STORE, key);
  if (!encrypted) return null;
  const crypto = getWebCrypto();
  const masterKey = await getMasterKey();
  const plaintext = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: Uint8Array.from(encrypted.iv),
      additionalData: new TextEncoder().encode(key),
    },
    masterKey,
    Uint8Array.from(encrypted.ciphertext),
  );
  return new TextDecoder().decode(plaintext);
}

export async function setItemAsync(key: string, value: string, options?: SecureStore.SecureStoreOptions): Promise<void> {
  if (Platform.OS !== 'web') return SecureStore.setItemAsync(key, value, options);

  const crypto = getWebCrypto();
  const masterKey = await getMasterKey();
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData: new TextEncoder().encode(key),
    },
    masterKey,
    new TextEncoder().encode(value),
  );
  const encrypted: EncryptedValue = {
    iv: Array.from(iv),
    ciphertext: Array.from(new Uint8Array(ciphertext)),
  };
  await writeRecord(VALUE_STORE, key, encrypted);
}

export async function deleteItemAsync(key: string, options?: SecureStore.SecureStoreOptions): Promise<void> {
  if (Platform.OS !== 'web') return SecureStore.deleteItemAsync(key, options);
  await removeRecord(VALUE_STORE, key);
}

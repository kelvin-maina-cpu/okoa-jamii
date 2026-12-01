import { gcm } from '@noble/ciphers/aes.js';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { getItemAsync, setItemAsync } from './secureStorage';

const KEY_STORAGE_NAME = 'okoa_jamii_incident_encryption_key_v1';
const ENVELOPE_PREFIX = 'ojenc:v1:';
const KEY_BYTES = 32;
const NONCE_BYTES = 12;

export class IncidentEncryptionError extends Error {
  constructor(message = 'Secure local report storage is unavailable. Existing reports were kept on this device.') {
    super(message);
    this.name = 'IncidentEncryptionError';
  }
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[a-f\d]*$/i.test(hex)) throw new IncidentEncryptionError('Encrypted report data is invalid. Reports were not deleted.');
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  return bytes;
}

function utf8Encode(value: string): Uint8Array {
  const encoded = encodeURIComponent(value);
  const bytes: number[] = [];
  for (let index = 0; index < encoded.length; index += 1) {
    if (encoded[index] === '%') {
      bytes.push(Number.parseInt(encoded.slice(index + 1, index + 3), 16));
      index += 2;
    } else {
      bytes.push(encoded.charCodeAt(index));
    }
  }
  return Uint8Array.from(bytes);
}

function utf8Decode(bytes: Uint8Array): string {
  const escaped = Array.from(bytes, (byte) => `%${byte.toString(16).padStart(2, '0')}`).join('');
  return decodeURIComponent(escaped);
}

let cachedKey: Uint8Array | null = null;
let keyPromise: Promise<Uint8Array> | null = null;

async function readKey(allowCreate: boolean): Promise<Uint8Array> {
  if (cachedKey) return cachedKey;
  if (keyPromise) return keyPromise;

  keyPromise = (async () => {
    try {
      const stored = await getItemAsync(KEY_STORAGE_NAME);
      if (stored) {
        const key = fromHex(stored);
        if (key.length !== KEY_BYTES) throw new IncidentEncryptionError('The secure report encryption key is invalid. Existing reports were not deleted.');
        cachedKey = key;
        return key;
      }
      if (!allowCreate) throw new IncidentEncryptionError('The key for encrypted reports is unavailable. Reports were not deleted; restore the original device key or contact support.');

      const key = await Crypto.getRandomBytesAsync(KEY_BYTES);
      if (key.length !== KEY_BYTES) throw new IncidentEncryptionError('Secure random key generation failed. No report was saved.');
      await setItemAsync(KEY_STORAGE_NAME, toHex(key), {
        keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      });
      cachedKey = key;
      return key;
    } catch (error) {
      if (error instanceof IncidentEncryptionError) throw error;
      throw new IncidentEncryptionError('The secure report encryption key could not be accessed. Existing reports were kept and no new report was saved.');
    }
  })();

  try {
    return await keyPromise;
  } finally {
    keyPromise = null;
  }
}

export function isEncryptedIncidentPayload(value: string): boolean {
  return value.startsWith(ENVELOPE_PREFIX);
}

export async function encryptIncidentPayload(plaintext: string, associatedData: string): Promise<string> {
  const key = await readKey(true);
  try {
    const nonce = await Crypto.getRandomBytesAsync(NONCE_BYTES);
    if (nonce.length !== NONCE_BYTES) throw new Error('Secure nonce generation failed');
    const sealed = gcm(key, nonce, utf8Encode(associatedData)).encrypt(utf8Encode(plaintext));
    return `${ENVELOPE_PREFIX}${toHex(nonce)}:${toHex(sealed)}`;
  } catch {
    throw new IncidentEncryptionError('Report encryption failed. The report was not written to local storage.');
  }
}

export async function decryptIncidentPayload(envelope: string, associatedData: string): Promise<string> {
  if (!isEncryptedIncidentPayload(envelope)) throw new IncidentEncryptionError('A report is still in plaintext migration state. It was not changed or deleted.');
  const key = await readKey(false);
  const parts = envelope.slice(ENVELOPE_PREFIX.length).split(':');
  if (parts.length !== 2) throw new IncidentEncryptionError('Encrypted report data is invalid. Reports were not deleted.');
  const nonce = fromHex(parts[0]);
  const sealed = fromHex(parts[1]);
  if (nonce.length !== NONCE_BYTES || sealed.length < 16) throw new IncidentEncryptionError('Encrypted report data is incomplete. Reports were not deleted.');
  try {
    const plaintext = gcm(key, nonce, utf8Encode(associatedData)).decrypt(sealed);
    return utf8Decode(plaintext);
  } catch {
    throw new IncidentEncryptionError('A report could not be authenticated with this device key. Reports were not deleted.');
  }
}

/** Ensures every open operation uses the OS-protected key without creating a replacement. */
export async function verifyIncidentEncryptionKey(): Promise<void> {
  await readKey(false);
}

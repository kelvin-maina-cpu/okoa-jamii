import { AuthTokens, AuthUser } from '../types/auth';
import { deleteItemAsync, getItemAsync, setItemAsync } from './secureStorage';

const AUTH_STORAGE_KEY = 'okoa_jamii_auth_tokens';
const AUTH_USER_KEY = 'okoa_jamii_cached_user';

export async function saveTokens(tokens: AuthTokens): Promise<void> {
  await setItemAsync(AUTH_STORAGE_KEY, JSON.stringify(tokens));
}

export async function loadTokens(): Promise<AuthTokens | null> {
  const raw = await getItemAsync(AUTH_STORAGE_KEY);
  if (!raw) return null;
  return JSON.parse(raw) as AuthTokens;
}

export async function saveCachedUser(user: AuthUser): Promise<void> {
  await setItemAsync(AUTH_USER_KEY, JSON.stringify(user));
}

export async function loadCachedUser(): Promise<AuthUser | null> {
  const raw = await getItemAsync(AUTH_USER_KEY);
  if (!raw) return null;
  return JSON.parse(raw) as AuthUser;
}

export async function clearTokens(): Promise<void> {
  await Promise.all([
    deleteItemAsync(AUTH_STORAGE_KEY),
    deleteItemAsync(AUTH_USER_KEY),
  ]);
}

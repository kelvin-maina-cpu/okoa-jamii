const isDevelopment = typeof __DEV__ === 'undefined'
  ? process.env.NODE_ENV !== 'production'
  : __DEV__;

export function resolveApiBaseUrl(configuredValue: string | undefined, production: boolean, variableName: string): string {
  const configured = configuredValue?.trim();
  if (!configured && production) throw new Error(`${variableName} must be set for production builds`);
  const value = configured || 'http://localhost:5000/api';
  let url: URL;
  try { url = new URL(value); }
  catch { throw new Error(`${variableName} must be an absolute API URL ending in /api`); }
  if (url.username || url.password || url.search || url.hash || !url.pathname.replace(/\/+$/, '').endsWith('/api')) {
    throw new Error(`${variableName} must be an API base URL ending in /api without credentials, query, or fragment`);
  }
  if (production) {
    const host = url.hostname.toLowerCase();
    if (url.protocol !== 'https:') throw new Error(`${variableName} must use HTTPS in production`);
    if (host === 'localhost' || host.endsWith('.localhost') || host === '127.0.0.1' || host === '[::1]' || host === '0.0.0.0') {
      throw new Error(`${variableName} must not point to a localhost address in production`);
    }
  }
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}`;
}

export const API_BASE_URL = resolveApiBaseUrl(
  process.env.EXPO_PUBLIC_API_BASE_URL,
  !isDevelopment,
  'EXPO_PUBLIC_API_BASE_URL',
);

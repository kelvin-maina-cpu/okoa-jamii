import { ApiError } from '../services/apiClient';

/**
 * Citizens should never see raw exceptions such as
 * "fetch failed: java.net.ConnectException". Diagnostics stay in developer logs.
 */
export function logDiagnostic(context: string, error: unknown): void {
  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.warn(`[Okoa Jamii] ${context}`, error);
  }
}

const NETWORK_HINTS = [
  /network request failed/i,
  /failed to fetch/i,
  /fetch failed/i,
  /connectexception/i,
  /unable to resolve host/i,
  /econnrefused/i,
  /econnreset/i,
  /socket/i,
  /timed? ?out/i,
  /network error/i,
];

export function isNetworkError(error: unknown): boolean {
  if (error instanceof ApiError) return false;
  if (error instanceof TypeError) return true;
  const message = error instanceof Error ? error.message : '';
  return NETWORK_HINTS.some((pattern) => pattern.test(message));
}

export type AuthAction = 'login' | 'register' | 'session';

export function friendlyAuthError(error: unknown, action: AuthAction): string {
  logDiagnostic(`auth:${action}`, error);

  if (isNetworkError(error)) {
    return "We couldn't connect to Okoa Jamii. Check your internet connection and try again.";
  }

  if (error instanceof ApiError) {
    if (error.statusCode === 401) {
      return action === 'login'
        ? 'The phone number or password you entered is not recognised.'
        : 'Your session is no longer valid. Please sign in again.';
    }
    if (error.statusCode === 403) return 'This account is not allowed to do that. Contact an administrator for help.';
    if (error.statusCode === 409) return 'An account already exists with these details. Try signing in instead.';
    if (error.statusCode === 429) return 'Too many attempts. Please wait a moment and try again.';
    if (error.statusCode === 400) return 'Please check the details you entered and try again.';
    if (error.statusCode >= 500) return 'Okoa Jamii is having trouble right now. Please try again in a moment.';
    return 'We could not complete that request. Please try again.';
  }

  return action === 'register'
    ? 'We could not create your account. Please try again.'
    : 'We could not sign you in. Please try again.';
}

export function friendlyDataError(error: unknown, fallback: string): string {
  logDiagnostic('data', error);
  if (isNetworkError(error)) return "We couldn't reach Okoa Jamii. Check your connection and try again.";
  if (error instanceof ApiError && error.statusCode >= 500) {
    return 'Okoa Jamii is temporarily unavailable. Please try again shortly.';
  }
  if (error instanceof ApiError && error.statusCode === 401) {
    return 'Your session expired. Sign in again to continue.';
  }
  return fallback;
}

/** Some queued rows may hold a raw exception from an older app version. */
export function citizenText(raw: string | undefined, fallback: string): string {
  const message = raw?.trim();
  if (!message || message.length > 180) return fallback;
  if (/fetch failed|connectexception|java\.|econnrefused|syntaxerror|sqlite|stack trace|undefined is not/i.test(message)) {
    return fallback;
  }
  return message;
}

/** Server-provided messages are only shown when they look like a human sentence. */
export function safeServerMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback;
  const message = error.message?.trim();
  if (!message || message.length > 160) return fallback;
  if (/invalid request body|internal server error|stack|exception|undefined/i.test(message)) return fallback;
  return message;
}

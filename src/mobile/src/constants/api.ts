import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { secureStorage } from '../lib/secureStorage';
const USER_TOKEN_KEY = 'auth-token';
const ADMIN_TOKEN_KEY = 'auth-admin-token';

const PRODUCTION_API_URL = 'https://portal-production-11b7.up.railway.app';

function getApiBaseUrl(port: number): string {
  // In production (standalone) builds, always use the Railway-hosted API.
  if (!__DEV__) {
    return PRODUCTION_API_URL;
  }

  // Always check Expo's detected host IP first — works for both iOS and
  // Android physical devices connected via Expo Go over LAN.
  const debuggerHost =
    Constants.expoConfig?.hostUri ??
    (Constants.manifest as any)?.debuggerHost ??
    '';
  const ip = debuggerHost.split(':')[0];

  if (ip) {
    return `http://${ip}:${port}`;
  }

  // Web and iOS simulator use localhost; Android emulator uses 10.0.2.2
  if (Platform.OS === 'web') {
    return `http://localhost:${port}`;
  }

  if (Platform.OS === 'android') {
    return `http://10.0.2.2:${port}`;
  }

  return `http://localhost:${port}`;
}

// Mobile and web portals share the same API service.
export const API_BASE_URL = getApiBaseUrl(3125);
export const ADMIN_API_BASE_URL = getApiBaseUrl(3125);

// Module-level cache — updated by setToken and refreshed from SecureStore on each call
let authToken: string | null = null;
let adminAuthToken: string | null = null;

export function setToken(token: string | null) {
  authToken = token;
}

export function setAdminToken(token: string | null) {
  adminAuthToken = token;
}

export function getToken(): string | null {
  return authToken;
}

export function getAdminToken(): string | null {
  return adminAuthToken;
}

async function fetchWithAuth(
  baseUrl: string,
  path: string,
  options: RequestInit,
  tokenCache: string | null,
  tokenSetter: (token: string | null) => void,
  tokenKey: string,
): Promise<Response> {
  let tokenToUse = tokenCache;
  if (!tokenToUse) {
    try {
      const stored = await secureStorage.getItem(tokenKey);
      if (stored) {
        tokenToUse = stored;
        tokenSetter(stored);
      }
    } catch {
      // SecureStore unavailable — proceed without token
    }
  }

  const headers: Record<string, string> = {
    ...((options.headers as Record<string, string>) || {}),
  };

  // Only set JSON content type when there is a request body.
  const hasBody = options.body !== undefined && options.body !== null;
  const hasContentType = Object.keys(headers).some((key) => key.toLowerCase() === 'content-type');
  if (hasBody && !hasContentType) {
    headers['Content-Type'] = 'application/json';
  }

  if (tokenToUse) {
    headers['x-auth-token'] = tokenToUse;
    headers.Authorization = `Bearer ${tokenToUse}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    return await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function apiFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  return fetchWithAuth(API_BASE_URL, path, options, authToken, setToken, USER_TOKEN_KEY);
}

export async function apiFetchAdmin(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  return fetchWithAuth(
    ADMIN_API_BASE_URL,
    path,
    options,
    adminAuthToken,
    setAdminToken,
    ADMIN_TOKEN_KEY,
  );
}

import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Employee, Project } from '../domain/models';

const tokenKey = 'asco_account_session';
let serverUrl: string | undefined;
let token: string | null | undefined;
export class AccountError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function getServerUrl(): Promise<string> {
  if (serverUrl) return serverUrl;
  let hostname = 'localhost';
  if (Platform.OS === 'web') hostname = window.location.hostname;
  else if (Constants.expoConfig?.hostUri)
    hostname = new URL(`http://${Constants.expoConfig.hostUri}`).hostname;
  else if (Platform.OS === 'android') hostname = '10.0.2.2';
  const resolved =
    process.env.EXPO_PUBLIC_API_URL ||
    (__DEV__ ? `http://${hostname}:4000` : Platform.OS === 'web' ? window.location.origin : '');
  if (!resolved)
    throw new Error('The app connection is not configured. Contact your administrator.');
  const url = new URL(resolved);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !['', '/'].includes(url.pathname)
  )
    throw new Error('The app connection is not configured correctly. Contact your administrator.');
  serverUrl = url.origin;
  return serverUrl;
}
async function getToken() {
  if (Platform.OS === 'web') return null;
  if (token === undefined) token = await SecureStore.getItemAsync(tokenKey);
  return token;
}
export async function saveToken(value?: string) {
  if (Platform.OS === 'web') return;
  token = value || null;
  if (value) await SecureStore.setItemAsync(tokenKey, value);
  else await SecureStore.deleteItemAsync(tokenKey);
}
export async function accountRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const origin = await getServerUrl();
  const current = await getToken();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), path === '/files' ? 60000 : 15000);
  try {
    const response = await fetch(`${origin}/api${path}`, {
      method,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-ASCO-Client': 'app',
        'X-ASCO-Request': '1',
        ...(current ? { Authorization: `Bearer ${current}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      const result: unknown = await response.json().catch(() => undefined);
      const action =
        path === '/files'
          ? 'File upload'
          : path === '/workspace/commands'
            ? 'Saving record'
            : 'Request';
      const message =
        result &&
        typeof result === 'object' &&
        'error' in result &&
        typeof result.error === 'string' &&
        result.error.trim()
          ? result.error
          : `${action} failed (HTTP ${response.status}). Please contact your administrator if this continues.`;
      throw new AccountError(response.status, message);
    }
    return response.status === 204 ? (undefined as T) : response.json();
  } catch (error) {
    if (error instanceof AccountError) throw error;
    throw new Error(
      'Cannot reach the account server. Check the server address and your connection.',
    );
  } finally {
    clearTimeout(timeout);
  }
}
export type AccountResponse = { user: Employee; projects: Project[] };
export async function accountFile(path: string): Promise<Blob> {
  if (!/^\/api\/files\/[a-f0-9-]+(?:\?share=1)?$/.test(path))
    throw new Error('Invalid file reference');
  const origin = await getServerUrl();
  const current = await getToken();
  const response = await fetch(`${origin}${path}`, {
    credentials: 'include',
    headers: {
      'X-ASCO-Client': 'app',
      ...(current ? { Authorization: `Bearer ${current}` } : {}),
    },
  });
  if (!response.ok) throw new Error('File unavailable or access denied');
  return response.blob();
}
export async function getAdminUrl() {
  return getServerUrl();
}

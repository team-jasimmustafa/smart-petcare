import AsyncStorage from '@react-native-async-storage/async-storage';

const TOKEN_KEY = '@smart-petcare/jwt/v1';

const API_BASE = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:5000').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

let memoryToken: string | null = null;

export async function getToken(): Promise<string | null> {
  if (memoryToken) return memoryToken;
  memoryToken = await AsyncStorage.getItem(TOKEN_KEY);
  return memoryToken;
}

export async function setToken(token: string | null): Promise<void> {
  memoryToken = token;
  if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
  else await AsyncStorage.removeItem(TOKEN_KEY);
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  form?: FormData;
  auth?: boolean;
  query?: Record<string, string | number | boolean | undefined | null>;
};

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: string;
  details?: unknown;
  count?: number;
};

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const base = `${API_BASE}/api${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return base;
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    params.set(key, String(value));
  });
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.auth !== false) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let body: BodyInit | undefined;
  if (options.form) {
    body = options.form;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? (options.body || options.form ? 'POST' : 'GET'),
      headers,
      body,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  let json: ApiEnvelope<T> | null = null;
  try {
    json = (await response.json()) as ApiEnvelope<T>;
  } catch {
    json = null;
  }

  if (!response.ok) {
    if (response.status === 401) await setToken(null);
    throw new ApiError(
      response.status,
      json?.message ?? `Request failed (${response.status})`,
      json?.details,
    );
  }

  if (json && Object.prototype.hasOwnProperty.call(json, 'data')) return json.data as T;
  return json as T;
}

export async function apiList<T>(path: string, options: RequestOptions = {}): Promise<T[]> {
  const data = await apiRequest<T[]>(path, options);
  return Array.isArray(data) ? data : [];
}

/** Append a local file URI as multipart `image` for React Native / Expo. */
export function appendImage(form: FormData, uri: string, field = 'image'): void {
  const name = uri.split('/').pop() || 'photo.jpg';
  const match = /\.(\w+)$/.exec(name);
  const ext = match?.[1]?.toLowerCase() ?? 'jpg';
  const type = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  form.append(field, { uri, name, type } as unknown as Blob);
}

export { API_BASE };

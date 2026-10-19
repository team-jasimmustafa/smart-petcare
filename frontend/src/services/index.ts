import AsyncStorage from '@react-native-async-storage/async-storage';
import { createSeedData, demoCredentials } from '../data/seed';
import type { AppData, RegistrationInput, Session, User } from '../types';

const KEYS = {
  data: '@smart-petcare/app-data/v1',
  session: '@smart-petcare/session/v1',
  credentials: '@smart-petcare/credentials/v1',
} as const;

export interface KeyValueStorage {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
}

export const appStorage: KeyValueStorage = {
  async get<T>(key: string) {
    const value = await AsyncStorage.getItem(key);
    if (value === null) return null;
    try {
      return JSON.parse(value) as T;
    } catch {
      throw new Error(`Stored data for "${key}" is invalid.`);
    }
  },
  async set<T>(key: string, value: T) {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  },
  async remove(key: string) {
    await AsyncStorage.removeItem(key);
  },
};

export interface AppDataRepository {
  load(): Promise<AppData>;
  save(data: AppData): Promise<void>;
  reset(): Promise<AppData>;
}

export function createAppDataRepository(storage: KeyValueStorage = appStorage): AppDataRepository {
  return {
    async load() {
      const stored = await storage.get<AppData>(KEYS.data);
      const seeded = createSeedData();
      if (stored) {
        const knownUsers = new Set(stored.users.map((user) => user.id));
        return {
          ...stored,
          users: [
            ...stored.users.map((user) => ({
              ...user,
              accountStatus: user.accountStatus ?? 'active',
              vetApprovalStatus: user.role === 'vet' ? (user.vetApprovalStatus ?? 'approved') : undefined,
            })),
            ...seeded.users.filter((user) => !knownUsers.has(user.id)),
          ],
          notifications: stored.notifications ?? seeded.notifications,
          notificationReadState: stored.notificationReadState ?? [],
          systemSettings: {
            ...seeded.systemSettings,
            ...(stored.systemSettings ?? {}),
          },
        };
      }
      await storage.set(KEYS.data, seeded);
      return seeded;
    },
    async save(data) {
      await storage.set(KEYS.data, data);
    },
    async reset() {
      const seeded = createSeedData();
      await storage.set(KEYS.data, seeded);
      return seeded;
    },
  };
}

export interface SessionRepository {
  load(): Promise<Session | null>;
  save(session: Session): Promise<void>;
  clear(): Promise<void>;
}

export function createSessionRepository(storage: KeyValueStorage = appStorage): SessionRepository {
  return {
    load: () => storage.get<Session>(KEYS.session),
    save: (session) => storage.set(KEYS.session, session),
    clear: () => storage.remove(KEYS.session),
  };
}

export interface AuthService {
  login(identifier: string, password: string, users: User[]): Promise<User>;
  register(input: RegistrationInput, users: User[]): Promise<User>;
  requestPasswordReset(identifier: string, users: User[]): Promise<void>;
}

type CredentialRecord = {
  userId: string;
  email: string;
  password: string;
};

export interface CredentialRepository {
  verify(user: User, password: string): Promise<boolean>;
  set(user: User, password: string): Promise<void>;
}

export function createCredentialRepository(storage: KeyValueStorage = appStorage): CredentialRepository {
  const load = () => storage.get<CredentialRecord[]>(KEYS.credentials);
  return {
    async verify(user, password) {
      const records = await load() ?? [];
      const stored = records.find(
        (item) => item.userId === user.id || item.email === user.email.toLowerCase(),
      );
      if (stored) return stored.password === password;
      const seeded = Object.values(demoCredentials).find(
        (item) => item.email === user.email.toLowerCase(),
      );
      return seeded?.password === password;
    },
    async set(user, password) {
      const records = await load() ?? [];
      const next: CredentialRecord = {
        userId: user.id,
        email: user.email.toLowerCase(),
        password,
      };
      await storage.set(KEYS.credentials, [
        ...records.filter(
          (item) => item.userId !== user.id && item.email !== user.email.toLowerCase(),
        ),
        next,
      ]);
    },
  };
}

export const credentialRepository = createCredentialRepository();

export const mockAuthService: AuthService = {
  async login(identifier, password, users) {
    await delay(350);
    const normalized = identifier.trim().toLowerCase();
    const user = users.find(
      (candidate) =>
        candidate.email.toLowerCase() === normalized ||
        candidate.phone?.replace(/\s/g, '') === identifier.replace(/\s/g, ''),
    );
    if (!user || !(await credentialRepository.verify(user, password))) {
      throw new Error('Invalid email/phone or password.');
    }
    if (user.accountStatus === 'suspended') {
      throw new Error('This account is suspended. Contact an administrator.');
    }
    if (user.role === 'vet' && user.vetApprovalStatus !== 'approved') {
      throw new Error('Veterinarian access requires an active, approved account.');
    }
    return user;
  },
  async register(input, users) {
    await delay(350);
    const email = input.email.trim().toLowerCase();
    if (users.some((user) => user.email.toLowerCase() === email)) {
      throw new Error('An account with this email already exists.');
    }
    if (!input.name.trim() || !email || input.password.length < 6) {
      throw new Error('Enter a name, valid email, and a password of at least 6 characters.');
    }
    return {
      id: makeId('user'),
      name: input.name.trim(),
      email,
      phone: input.phone?.trim(),
      role: input.role ?? 'owner',
      accountStatus: 'active',
      createdAt: new Date().toISOString(),
    };
  },
  async requestPasswordReset(identifier, users) {
    await delay(300);
    const normalized = identifier.trim().toLowerCase();
    if (!users.some((user) => user.email.toLowerCase() === normalized)) {
      throw new Error('No account was found for that email.');
    }
  },
};

export interface BackendHealth {
  status: 'ok' | 'offline';
  service: string;
  timestamp: string;
  latencyMs: number;
  message?: string;
}

export interface HealthService {
  check(): Promise<BackendHealth>;
}

export function createBackendHealthService(
  baseUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:5000',
): HealthService {
  return {
    async check() {
      const startedAt = Date.now();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/health`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Health check returned ${response.status}.`);
        const body = (await response.json()) as {
          status?: string;
          service?: string;
          timestamp?: string;
        };
        return {
          status: body.status === 'ok' ? 'ok' : 'offline',
          service: body.service ?? 'smart-petcare-api',
          timestamp: body.timestamp ?? new Date().toISOString(),
          latencyMs: Date.now() - startedAt,
        };
      } catch (error) {
        return {
          status: 'offline',
          service: 'smart-petcare-api',
          timestamp: new Date().toISOString(),
          latencyMs: Date.now() - startedAt,
          message: error instanceof Error ? error.message : 'Backend is unavailable.',
        };
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}

export const appDataRepository = createAppDataRepository();
export const sessionRepository = createSessionRepository();
export const backendHealthService = createBackendHealthService();

/** True when the device can reach the network (API or a public probe). */
export async function isInternetReachable(): Promise<boolean> {
  const apiBase = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:5000').replace(/\/$/, '');
  const probes = [`${apiBase}/api/health`, 'https://www.gstatic.com/generate_204'];

  for (const url of probes) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    try {
      const response = await fetch(url, { method: 'GET', signal: controller.signal });
      if (response.ok || response.status === 204) return true;
    } catch {
      // Try the next probe.
    } finally {
      clearTimeout(timeout);
    }
  }

  return false;
}

export function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

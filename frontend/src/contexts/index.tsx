import {
  createContext,
  PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AppData,
  ChatMessage,
  Consultation,
  DietPlan,
  GuidanceArticle,
  NotificationPreferences,
  NotificationEvent,
  SystemSettings,
  Payment,
  Pet,
  RegistrationInput,
  Reminder,
  Session,
  SymptomCheck,
  TrackingEntry,
  User,
  Vaccination,
} from '../types';
import {
  adminApi,
  alertsApi,
  authApi,
  bootstrapAppData,
  consultationsApi,
  dietPlansApi,
  getToken,
  guidanceApi,
  notificationsApi,
  paymentsApi,
  petsApi,
  remindersApi,
  setToken,
  symptomsApi,
  trackingApi,
  vaccinationsApi,
} from '../api';
import { emptyAppData } from '../api/mappers';
import { backendHealthService, type BackendHealth } from '../services';
import { ToastProvider } from '../components/Toast';

type AsyncState = {
  isLoading: boolean;
  error: string | null;
};

type AppContextValue = AsyncState & {
  health: BackendHealth | null;
  refreshHealth: () => Promise<void>;
  clearError: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: PropsWithChildren) {
  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [state, setState] = useState<AsyncState>({ isLoading: true, error: null });

  const refreshHealth = useCallback(async () => {
    setState({ isLoading: true, error: null });
    try {
      const result = await backendHealthService.check();
      setHealth(result);
      setState({
        isLoading: false,
        error: result.status === 'offline' ? result.message ?? 'Backend is offline.' : null,
      });
    } catch (error) {
      setState({ isLoading: false, error: getErrorMessage(error) });
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const value = useMemo(
    () => ({
      ...state,
      health,
      refreshHealth,
      clearError: () => setState((current) => ({ ...current, error: null })),
    }),
    [health, refreshHealth, state],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

type AuthContextValue = AsyncState & {
  session: Session | null;
  user: User | null;
  login: (identifier: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  register: (input: RegistrationInput) => Promise<{ user: User; awaitingApproval: boolean }>;
  requestPasswordReset: (identifier: string) => Promise<{ message: string; code?: string }>;
  verifyResetCode: (identifier: string, code: string) => Promise<void>;
  resetPassword: (identifier: string, code: string, password: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updateProfile: (patch: Partial<User>) => Promise<User>;
  uploadAvatar: (uri: string) => Promise<User>;
  clearError: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [state, setState] = useState<AsyncState>({ isLoading: true, error: null });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await getToken();
        if (!token) {
          if (active) setState({ isLoading: false, error: null });
          return;
        }
        const me = await authApi.me();
        if (!active) return;
        setUser(me);
        setSession({ userId: me.id, issuedAt: new Date().toISOString() });
        setState({ isLoading: false, error: null });
      } catch {
        await setToken(null);
        if (active) {
          setUser(null);
          setSession(null);
          setState({ isLoading: false, error: null });
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const run = useCallback(async <T,>(work: () => Promise<T>) => {
    setState({ isLoading: true, error: null });
    try {
      const result = await work();
      setState({ isLoading: false, error: null });
      return result;
    } catch (error) {
      setState({ isLoading: false, error: getErrorMessage(error) });
      throw error;
    }
  }, []);

  const establish = useCallback((next: User) => {
    setUser(next);
    setSession({ userId: next.id, issuedAt: new Date().toISOString() });
    return next;
  }, []);

  const login = useCallback(
    (identifier: string, password: string) =>
      run(async () => establish(await authApi.login(identifier, password))),
    [establish, run],
  );

  const register = useCallback(
    (input: RegistrationInput) =>
      run(async () => {
        const result = await authApi.register(input);
        if (result.awaitingApproval) {
          return { user: result.user, awaitingApproval: true as const };
        }
        return { user: establish(result.user), awaitingApproval: false as const };
      }),
    [establish, run],
  );

  const logout = useCallback(
    () =>
      run(async () => {
        const { unregisterPushNotifications } = await import('../services/pushNotifications');
        await unregisterPushNotifications();
        await authApi.logout();
        setUser(null);
        setSession(null);
      }),
    [run],
  );

  const requestPasswordReset = useCallback(
    (identifier: string) => run(() => authApi.forgotPassword(identifier)),
    [run],
  );

  const verifyResetCode = useCallback(
    (identifier: string, code: string) => run(() => authApi.verifyResetCode(identifier, code)),
    [run],
  );

  const resetPassword = useCallback(
    (identifier: string, code: string, password: string) =>
      run(() => authApi.resetPassword(identifier, code, password)),
    [run],
  );

  const changePassword = useCallback(
    (currentPassword: string, newPassword: string) =>
      run(() => authApi.changePassword(currentPassword, newPassword)),
    [run],
  );

  const updateProfile = useCallback(
    (patch: Partial<User>) =>
      run(async () => {
        const next = await authApi.updateProfile(patch);
        setUser(next);
        return next;
      }),
    [run],
  );

  const uploadAvatar = useCallback(
    (uri: string) =>
      run(async () => {
        const next = await authApi.uploadAvatar(uri);
        setUser(next);
        return next;
      }),
    [run],
  );

  const value = useMemo(
    () => ({
      ...state,
      session,
      user,
      login,
      logout,
      register,
      requestPasswordReset,
      verifyResetCode,
      resetPassword,
      changePassword,
      updateProfile,
      uploadAvatar,
      clearError: () => setState((current) => ({ ...current, error: null })),
    }),
    [
      changePassword,
      login,
      logout,
      register,
      requestPasswordReset,
      resetPassword,
      session,
      state,
      updateProfile,
      uploadAvatar,
      user,
      verifyResetCode,
    ],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

type DataContextValue = AsyncState & {
  data: AppData | null;
  reload: () => Promise<void>;
  reset: () => Promise<void>;
  saveUser: (value: User) => Promise<void>;
  savePet: (value: Pet) => Promise<void>;
  removePet: (id: string) => Promise<void>;
  saveReminder: (value: Reminder) => Promise<Reminder>;
  removeReminder: (id: string) => Promise<void>;
  saveVaccination: (value: Vaccination) => Promise<Vaccination>;
  saveDietPlan: (value: DietPlan) => Promise<DietPlan>;
  saveSymptomCheck: (value: SymptomCheck) => Promise<void>;
  saveConsultation: (value: Consultation) => Promise<Consultation>;
  sendMessage: (value: Omit<ChatMessage, 'id' | 'sentAt'>) => Promise<ChatMessage>;
  savePayment: (value: Payment) => Promise<void>;
  saveGuidance: (value: GuidanceArticle) => Promise<void>;
  removeGuidance: (id: string) => Promise<void>;
  saveNotificationPreferences: (value: NotificationPreferences) => Promise<void>;
  saveNotification: (value: NotificationEvent) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markUserNotificationsRead: (userId: string, ids: string[]) => Promise<void>;
  saveTrackingEntry: (value: TrackingEntry) => Promise<void>;
  markAlertRead: (id: string) => Promise<void>;
  saveSystemSettings: (value: SystemSettings) => Promise<void>;
};

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const [data, setData] = useState<AppData | null>(null);
  const dataRef = useRef<AppData | null>(null);
  const [state, setState] = useState<AsyncState>({ isLoading: false, error: null });

  const applyData = useCallback((next: AppData) => {
    dataRef.current = next;
    setData(next);
  }, []);

  const reload = useCallback(async () => {
    if (!user) {
      applyData(emptyAppData());
      setState({ isLoading: false, error: null });
      return;
    }
    setState({ isLoading: true, error: null });
    try {
      applyData(await bootstrapAppData(user.role));
      setState({ isLoading: false, error: null });
    } catch (error) {
      setState({ isLoading: false, error: getErrorMessage(error) });
    }
  }, [applyData, user]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const patch = useCallback(
    async (producer: (current: AppData) => AppData | Promise<AppData>) => {
      const current = dataRef.current ?? emptyAppData();
      setState((value) => ({ ...value, error: null }));
      try {
        const next = await producer(current);
        applyData(next);
      } catch (error) {
        const message = getErrorMessage(error);
        setState((value) => ({ ...value, error: message }));
        throw error;
      }
    },
    [applyData],
  );

  const saveUser = useCallback(
    (value: User) =>
      patch(async (d) => {
        const previous = d.users.find((item) => item.id === value.id);
        if (user?.role === 'admin' && previous) {
          if (value.accountStatus && value.accountStatus !== previous.accountStatus) {
            const saved = await adminApi.setUserStatus(value.id, value.accountStatus);
            return { ...d, users: upsert(d.users, saved) };
          }
          if (
            value.vetApprovalStatus &&
            value.vetApprovalStatus !== previous.vetApprovalStatus &&
            (value.vetApprovalStatus === 'approved' || value.vetApprovalStatus === 'rejected')
          ) {
            const saved = await adminApi.setVetApproval(value.id, value.vetApprovalStatus);
            return { ...d, users: upsert(d.users, saved) };
          }
        }
        if (value.id === user?.id) {
          const saved = await authApi.updateProfile(value);
          return { ...d, users: upsert(d.users, saved) };
        }
        return { ...d, users: upsert(d.users, value) };
      }),
    [patch, user?.id, user?.role],
  );

  const savePet = useCallback(
    (value: Pet) =>
      patch(async (d) => {
        const saved = await petsApi.save(value);
        return { ...d, pets: upsert(d.pets, saved) };
      }),
    [patch],
  );

  const removePet = useCallback(
    (id: string) =>
      patch(async (d) => {
        await petsApi.remove(id);
        return {
          ...d,
          pets: d.pets.filter((item) => item.id !== id),
          alerts: d.alerts.filter((item) => item.petId !== id),
          reminders: d.reminders.filter((item) => item.petId !== id),
          vaccinations: d.vaccinations.filter((item) => item.petId !== id),
          dietPlans: d.dietPlans.filter((item) => item.petId !== id),
          symptomChecks: d.symptomChecks.filter((item) => item.petId !== id),
          tracking: d.tracking.filter((item) => item.petId !== id),
        };
      }),
    [patch],
  );

  const saveReminder = useCallback(
    async (value: Reminder) => {
      let saved: Reminder | undefined;
      await patch(async (d) => {
        if (value.completedAt && value.id && !value.id.startsWith('reminder-')) {
          const { completed, next } = await remindersApi.complete(value.id);
          saved = completed;
          let reminders = upsert(d.reminders, completed);
          if (next) reminders = upsert(reminders, next);
          return { ...d, reminders };
        }
        saved = await remindersApi.save(value);
        return { ...d, reminders: upsert(d.reminders, saved) };
      });
      if (!saved) throw new Error('Could not save the reminder.');
      return saved;
    },
    [patch],
  );

  const removeReminder = useCallback(
    (id: string) =>
      patch(async (d) => {
        await remindersApi.remove(id);
        return { ...d, reminders: d.reminders.filter((item) => item.id !== id) };
      }),
    [patch],
  );

  const saveVaccination = useCallback(
    async (value: Vaccination) => {
      let saved: Vaccination | undefined;
      await patch(async (d) => {
        saved = await vaccinationsApi.save(value);
        return { ...d, vaccinations: upsert(d.vaccinations, saved) };
      });
      if (!saved) throw new Error('Could not save the vaccination.');
      return saved;
    },
    [patch],
  );

  const saveDietPlan = useCallback(
    async (value: DietPlan) => {
      let saved: DietPlan | undefined;
      await patch(async (d) => {
        saved = await dietPlansApi.save(value);
        const dietPlans = d.dietPlans
          .filter((item) => !(saved!.active && item.petId === saved!.petId && item.id !== saved!.id))
          .map((item) =>
            saved!.active && item.petId === saved!.petId && item.id !== saved!.id
              ? { ...item, active: false }
              : item,
          );
        return { ...d, dietPlans: upsert(dietPlans, saved!) };
      });
      if (!saved) throw new Error('Could not save the diet plan.');
      return saved;
    },
    [patch],
  );

  const saveSymptomCheck = useCallback(
    (value: SymptomCheck) =>
      patch(async (d) => {
        const saved = await symptomsApi.create(value);
        return { ...d, symptomChecks: upsert(d.symptomChecks, saved) };
      }),
    [patch],
  );

  const saveConsultation = useCallback(async (value: Consultation) => {
    const current = dataRef.current ?? emptyAppData();
    setState((state) => ({ ...state, error: null }));
    try {
      const existing = current.consultations.find((item) => item.id === value.id);
      let saved = value;

      if (!existing || value.id.startsWith('consult-')) {
        saved = await consultationsApi.create({
          petId: value.petId,
          vetId: value.vetId,
          reason: value.reason,
          scheduledAt: value.scheduledAt,
        });
      } else if (value.status !== existing.status) {
        saved = await consultationsApi.updateStatus(value.id, value.status);
        saved = {
          ...existing,
          ...saved,
          ownerId: saved.ownerId || existing.ownerId,
          vetId: saved.vetId || existing.vetId,
          petId: saved.petId || existing.petId,
          ownerName: saved.ownerName ?? existing.ownerName,
          vetName: saved.vetName ?? existing.vetName,
        };
      } else if (value.report && value.report !== existing.report) {
        saved = await consultationsApi.saveReport(value.id, value.report);
        saved = {
          ...existing,
          ...saved,
          ownerName: saved.ownerName ?? existing.ownerName,
          vetName: saved.vetName ?? existing.vetName,
        };
      }

      applyData({ ...current, consultations: upsert(current.consultations, saved) });
      return saved;
    } catch (error) {
      const message = getErrorMessage(error);
      setState((state) => ({ ...state, error: message }));
      throw error;
    }
  }, [applyData]);

  const sendMessage = useCallback(
    async (value: Omit<ChatMessage, 'id' | 'sentAt'>) => {
      const message = await consultationsApi.sendMessage(value.consultationId, value.body);
      await patch((d) => ({ ...d, messages: [...d.messages, message] }));
      return message;
    },
    [patch],
  );

  const savePayment = useCallback(
    (value: Payment) =>
      patch(async (d) => {
        if (!value.id || value.id.startsWith('payment-')) {
          const created = await paymentsApi.create({
            consultationId: value.consultationId,
            amountCents: value.amountCents,
            methodLabel: value.methodLabel,
            currency: value.currency,
          });
          let payment = created;
          if (value.status === 'paid') {
            payment = await paymentsApi.setStatus(created.id, 'paid');
          }
          return { ...d, payments: upsert(d.payments, payment) };
        }
        if (value.status) {
          const updated = await paymentsApi.setStatus(value.id, value.status);
          return { ...d, payments: upsert(d.payments, updated) };
        }
        return { ...d, payments: upsert(d.payments, value) };
      }),
    [patch],
  );

  const saveGuidance = useCallback(
    (value: GuidanceArticle) =>
      patch(async (d) => {
        const saved = await guidanceApi.save(value);
        return { ...d, guidance: upsert(d.guidance, saved) };
      }),
    [patch],
  );

  const removeGuidance = useCallback(
    (id: string) =>
      patch(async (d) => {
        await guidanceApi.remove(id);
        return { ...d, guidance: d.guidance.filter((item) => item.id !== id) };
      }),
    [patch],
  );

  const saveNotificationPreferences = useCallback(
    (value: NotificationPreferences) =>
      patch(async (d) => {
        const saved = await notificationsApi.savePreferences(value);
        return {
          ...d,
          notificationPreferences: [
            ...d.notificationPreferences.filter((item) => item.userId !== saved.userId),
            saved,
          ],
        };
      }),
    [patch],
  );

  const saveNotification = useCallback(
    (value: NotificationEvent) =>
      patch(async (d) => ({ ...d, notifications: upsert(d.notifications, value) })),
    [patch],
  );

  const markNotificationRead = useCallback(
    (id: string) =>
      patch(async (d) => {
        await notificationsApi.markRead(id);
        return {
          ...d,
          notifications: d.notifications.map((item) =>
            item.id === id ? { ...item, readAt: item.readAt ?? new Date().toISOString() } : item,
          ),
        };
      }),
    [patch],
  );

  const markUserNotificationsRead = useCallback(
    (_userId: string, ids: string[]) =>
      patch(async (d) => {
        await Promise.all(ids.map((id) => notificationsApi.markRead(id).catch(() => undefined)));
        const readAt = new Date().toISOString();
        return {
          ...d,
          notifications: d.notifications.map((item) =>
            ids.includes(item.id) ? { ...item, readAt: item.readAt ?? readAt } : item,
          ),
        };
      }),
    [patch],
  );

  const saveTrackingEntry = useCallback(
    (value: TrackingEntry) =>
      patch(async (d) => {
        const saved = await trackingApi.save(value);
        return { ...d, tracking: upsert(d.tracking, saved) };
      }),
    [patch],
  );

  const markAlertRead = useCallback(
    (id: string) =>
      patch(async (d) => {
        await alertsApi.markRead(id);
        return {
          ...d,
          alerts: d.alerts.map((alert) =>
            alert.id === id ? { ...alert, readAt: alert.readAt ?? new Date().toISOString() } : alert,
          ),
        };
      }),
    [patch],
  );

  const saveSystemSettings = useCallback(
    (value: SystemSettings) =>
      patch(async (d) => {
        const saved = await adminApi.saveSettings(value);
        return { ...d, systemSettings: saved };
      }),
    [patch],
  );

  const reset = useCallback(async () => {
    await reload();
  }, [reload]);

  const value = useMemo<DataContextValue>(
    () => ({
      ...state,
      data,
      reload,
      reset,
      saveUser,
      savePet,
      removePet,
      saveReminder,
      removeReminder,
      saveVaccination,
      saveDietPlan,
      saveSymptomCheck,
      saveConsultation,
      sendMessage,
      savePayment,
      saveGuidance,
      removeGuidance,
      saveNotificationPreferences,
      saveNotification,
      markNotificationRead,
      markUserNotificationsRead,
      saveTrackingEntry,
      markAlertRead,
      saveSystemSettings,
    }),
    [
      data,
      markAlertRead,
      markNotificationRead,
      markUserNotificationsRead,
      reload,
      removeGuidance,
      removePet,
      removeReminder,
      reset,
      saveConsultation,
      saveDietPlan,
      saveGuidance,
      saveNotification,
      saveNotificationPreferences,
      savePayment,
      savePet,
      saveReminder,
      saveSymptomCheck,
      saveSystemSettings,
      saveTrackingEntry,
      saveUser,
      saveVaccination,
      sendMessage,
      state,
    ],
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <AppProvider>
      <ToastProvider>
        <AuthProvider>
          <DataProvider>{children}</DataProvider>
        </AuthProvider>
      </ToastProvider>
    </AppProvider>
  );
}

export function useApp(): AppContextValue {
  return useRequiredContext(AppContext, 'useApp', 'AppProvider');
}

export function useData(): DataContextValue {
  return useRequiredContext(DataContext, 'useData', 'DataProvider');
}

export function useAuth(): AuthContextValue {
  return useRequiredContext(AuthContext, 'useAuth', 'AuthProvider');
}

function upsert<T extends { id: string }>(items: T[], value: T): T[] {
  return items.some((item) => item.id === value.id)
    ? items.map((item) => (item.id === value.id ? value : item))
    : [...items, value];
}

function useRequiredContext<T>(
  context: React.Context<T | null>,
  hookName: string,
  providerName: string,
): T {
  const value = useContext(context);
  if (!value) throw new Error(`${hookName} must be used inside ${providerName}.`);
  return value;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

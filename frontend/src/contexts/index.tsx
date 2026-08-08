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
  PetAlert,
  RegistrationInput,
  Reminder,
  Session,
  SymptomCheck,
  TrackingEntry,
  User,
  Vaccination,
} from '../types';
import {
  appDataRepository,
  backendHealthService,
  credentialRepository,
  makeId,
  mockAuthService,
  sessionRepository,
  type BackendHealth,
} from '../services';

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

type DataContextValue = AsyncState & {
  data: AppData | null;
  reload: () => Promise<void>;
  reset: () => Promise<void>;
  saveUser: (value: User) => Promise<void>;
  savePet: (value: Pet) => Promise<void>;
  removePet: (id: string) => Promise<void>;
  saveReminder: (value: Reminder) => Promise<void>;
  removeReminder: (id: string) => Promise<void>;
  saveVaccination: (value: Vaccination) => Promise<void>;
  saveDietPlan: (value: DietPlan) => Promise<void>;
  saveSymptomCheck: (value: SymptomCheck) => Promise<void>;
  saveConsultation: (value: Consultation) => Promise<void>;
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
  const [data, setData] = useState<AppData | null>(null);
  const dataRef = useRef<AppData | null>(null);
  const [state, setState] = useState<AsyncState>({ isLoading: true, error: null });

  const applyData = useCallback((next: AppData) => {
    dataRef.current = next;
    setData(next);
  }, []);

  const reload = useCallback(async () => {
    setState({ isLoading: true, error: null });
    try {
      applyData(await appDataRepository.load());
      setState({ isLoading: false, error: null });
    } catch (error) {
      setState({ isLoading: false, error: getErrorMessage(error) });
    }
  }, [applyData]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const commit = useCallback(
    async (producer: (current: AppData) => AppData) => {
      const current = dataRef.current;
      if (!current) throw new Error('App data is not ready.');
      setState((value) => ({ ...value, error: null }));
      const next = producer(current);
      try {
        await appDataRepository.save(next);
        applyData(next);
      } catch (error) {
        const message = getErrorMessage(error);
        setState((value) => ({ ...value, error: message }));
        throw error;
      }
    },
    [applyData],
  );

  const saveUser = useCallback((value: User) => commit((d) => ({ ...d, users: upsert(d.users, value) })), [commit]);
  const savePet = useCallback((value: Pet) => commit((d) => ({ ...d, pets: upsert(d.pets, value) })), [commit]);
  const removePet = useCallback(
    (id: string) =>
      commit((d) => {
        const consultationIds = new Set(
          d.consultations.filter((item) => item.petId === id).map((item) => item.id),
        );
        const linkedPayments = d.payments.some(
          (item) => item.consultationId && consultationIds.has(item.consultationId),
        );
        if (consultationIds.size || linkedPayments) {
          throw new Error('This pet cannot be deleted because consultation or payment records must be retained.');
        }
        return {
          ...d,
          pets: d.pets.filter((item) => item.id !== id),
          alerts: d.alerts.filter((item) => item.petId !== id),
          reminders: d.reminders.filter((item) => item.petId !== id),
          vaccinations: d.vaccinations.filter((item) => item.petId !== id),
          dietPlans: d.dietPlans.filter((item) => item.petId !== id),
          symptomChecks: d.symptomChecks.filter((item) => item.petId !== id),
          tracking: d.tracking.filter((item) => item.petId !== id),
          notifications: d.notifications.filter((item) => item.petId !== id),
          messages: d.messages.filter((item) => !consultationIds.has(item.consultationId)),
        };
      }),
    [commit],
  );
  const saveReminder = useCallback(
    (value: Reminder) => commit((d) => ({ ...d, reminders: upsert(d.reminders, value) })),
    [commit],
  );
  const removeReminder = useCallback(
    (id: string) => commit((d) => ({ ...d, reminders: d.reminders.filter((item) => item.id !== id) })),
    [commit],
  );
  const saveVaccination = useCallback(
    (value: Vaccination) => commit((d) => ({ ...d, vaccinations: upsert(d.vaccinations, value) })),
    [commit],
  );
  const saveDietPlan = useCallback(
    (value: DietPlan) => commit((d) => ({ ...d, dietPlans: upsert(d.dietPlans, value) })),
    [commit],
  );
  const saveSymptomCheck = useCallback(
    (value: SymptomCheck) => commit((d) => ({ ...d, symptomChecks: upsert(d.symptomChecks, value) })),
    [commit],
  );
  const saveConsultation = useCallback(
    (value: Consultation) => commit((d) => ({ ...d, consultations: upsert(d.consultations, value) })),
    [commit],
  );
  const sendMessage = useCallback(
    async (value: Omit<ChatMessage, 'id' | 'sentAt'>) => {
      const message: ChatMessage = {
        ...value,
        id: makeId('message'),
        sentAt: new Date().toISOString(),
      };
      await commit((d) => ({ ...d, messages: [...d.messages, message] }));
      return message;
    },
    [commit],
  );
  const savePayment = useCallback(
    (value: Payment) => commit((d) => {
      if (
        value.status === 'paid' &&
        value.consultationId &&
        d.payments.some(
          (item) =>
            item.id !== value.id &&
            item.consultationId === value.consultationId &&
            item.status === 'paid',
        )
      ) {
        throw new Error('This consultation has already been paid.');
      }
      return { ...d, payments: upsert(d.payments, value) };
    }),
    [commit],
  );
  const saveGuidance = useCallback(
    (value: GuidanceArticle) => commit((d) => ({ ...d, guidance: upsert(d.guidance, value) })),
    [commit],
  );
  const removeGuidance = useCallback(
    (id: string) => commit((d) => ({ ...d, guidance: d.guidance.filter((item) => item.id !== id) })),
    [commit],
  );
  const saveNotificationPreferences = useCallback(
    (value: NotificationPreferences) =>
      commit((d) => ({
        ...d,
        notificationPreferences: [
          ...d.notificationPreferences.filter((item) => item.userId !== value.userId),
          value,
        ],
      })),
    [commit],
  );
  const saveNotification = useCallback(
    (value: NotificationEvent) => commit((d) => ({ ...d, notifications: upsert(d.notifications, value) })),
    [commit],
  );
  const markNotificationRead = useCallback(
    (id: string) => commit((d) => ({
      ...d,
      notifications: d.notifications.map((item) =>
        item.id === id ? { ...item, readAt: item.readAt ?? new Date().toISOString() } : item,
      ),
    })),
    [commit],
  );
  const markUserNotificationsRead = useCallback(
    (userId: string, ids: string[]) => commit((d) => {
      const existing = new Set(
        d.notificationReadState
          .filter((item) => item.userId === userId)
          .map((item) => item.notificationId),
      );
      const readAt = new Date().toISOString();
      return {
        ...d,
        notificationReadState: [
          ...d.notificationReadState,
          ...ids
            .filter((id) => !existing.has(id))
            .map((notificationId) => ({ userId, notificationId, readAt })),
        ],
      };
    }),
    [commit],
  );
  const saveTrackingEntry = useCallback(
    (value: TrackingEntry) => commit((d) => ({ ...d, tracking: upsert(d.tracking, value) })),
    [commit],
  );
  const markAlertRead = useCallback(
    (id: string) =>
      commit((d) => ({
        ...d,
        alerts: d.alerts.map((alert) =>
          alert.id === id ? { ...alert, readAt: alert.readAt ?? new Date().toISOString() } : alert,
        ),
      })),
    [commit],
  );
  const saveSystemSettings = useCallback(
    (value: SystemSettings) => commit((d) => ({ ...d, systemSettings: value })),
    [commit],
  );
  const reset = useCallback(async () => {
    setState({ isLoading: true, error: null });
    try {
      applyData(await appDataRepository.reset());
      setState({ isLoading: false, error: null });
    } catch (error) {
      setState({ isLoading: false, error: getErrorMessage(error) });
    }
  }, [applyData]);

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
      data, markAlertRead, markNotificationRead, markUserNotificationsRead, reload, removePet, removeReminder, reset, saveConsultation, saveDietPlan,
      removeGuidance, saveGuidance, saveNotificationPreferences, savePayment, savePet, saveReminder, saveSymptomCheck,
      saveNotification, saveSystemSettings, saveTrackingEntry, saveUser, saveVaccination, sendMessage, state,
    ],
  );
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

type AuthContextValue = AsyncState & {
  session: Session | null;
  user: User | null;
  login: (identifier: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  register: (input: RegistrationInput) => Promise<User>;
  requestPasswordReset: (identifier: string) => Promise<void>;
  resetPassword: (identifier: string, password: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const { data, isLoading: isDataLoading, saveUser } = useData();
  const [session, setSession] = useState<Session | null>(null);
  const [state, setState] = useState<AsyncState>({ isLoading: true, error: null });

  useEffect(() => {
    let active = true;
    sessionRepository
      .load()
      .then((stored) => {
        if (active) {
          setSession(stored);
          setState({ isLoading: false, error: null });
        }
      })
      .catch((error) => active && setState({ isLoading: false, error: getErrorMessage(error) }));
    return () => {
      active = false;
    };
  }, []);

  const establishSession = useCallback(async (user: User) => {
    const next = { userId: user.id, issuedAt: new Date().toISOString() };
    await sessionRepository.save(next);
    setSession(next);
    return user;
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

  const login = useCallback(
    (identifier: string, password: string) =>
      run(async () => establishSession(await mockAuthService.login(identifier, password, data?.users ?? []))),
    [data?.users, establishSession, run],
  );
  const register = useCallback(
    (input: RegistrationInput) =>
      run(async () => {
        const created = await mockAuthService.register(input, data?.users ?? []);
        await saveUser(created);
        await credentialRepository.set(created, input.password);
        return establishSession(created);
      }),
    [data?.users, establishSession, run, saveUser],
  );
  const logout = useCallback(
    () =>
      run(async () => {
        await sessionRepository.clear();
        setSession(null);
      }),
    [run],
  );
  const requestPasswordReset = useCallback(
    (identifier: string) => run(() => mockAuthService.requestPasswordReset(identifier, data?.users ?? [])),
    [data?.users, run],
  );
  const resetPassword = useCallback(
    (identifier: string, password: string) =>
      run(async () => {
        if (password.length < 6) throw new Error('Use a password of at least 6 characters.');
        const normalized = identifier.trim().toLowerCase();
        const account = data?.users.find((candidate) => candidate.email.toLowerCase() === normalized);
        if (!account) throw new Error('No account was found for that email.');
        await credentialRepository.set(account, password);
      }),
    [data?.users, run],
  );
  const sessionUser = data?.users.find((candidate) => candidate.id === session?.userId) ?? null;
  const user = sessionUser?.accountStatus === 'active' &&
    (sessionUser.role !== 'vet' || sessionUser.vetApprovalStatus === 'approved')
    ? sessionUser
    : null;
  const changePassword = useCallback(
    (currentPassword: string, newPassword: string) =>
      run(async () => {
        if (!user) throw new Error('You must be signed in to change your password.');
        if (!(await credentialRepository.verify(user, currentPassword))) {
          throw new Error('Current password is incorrect.');
        }
        if (newPassword.length < 8) throw new Error('Use a password of at least 8 characters.');
        await credentialRepository.set(user, newPassword);
      }),
    [run, user],
  );
  const value = useMemo(
    () => ({
      ...state,
      isLoading: state.isLoading || isDataLoading,
      session,
      user,
      login,
      logout,
      register,
      requestPasswordReset,
      resetPassword,
      changePassword,
    }),
    [changePassword, isDataLoading, login, logout, register, requestPasswordReset, resetPassword, session, state, user],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <AppProvider>
      <DataProvider>
        <AuthProvider>{children}</AuthProvider>
      </DataProvider>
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

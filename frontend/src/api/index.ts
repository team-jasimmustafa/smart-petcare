import type {
  AppData,
  ChatMessage,
  Consultation,
  DietPlan,
  GuidanceArticle,
  NotificationPreferences,
  Payment,
  Pet,
  RegistrationInput,
  Reminder,
  SymptomCheck,
  SystemSettings,
  TrackingEntry,
  User,
  UserRole,
  Vaccination,
} from '../types';
import { apiList, apiRequest, appendImage, setToken } from './client';
import {
  emptyAppData,
  mapAlert,
  mapConsultation,
  mapDietPlan,
  mapGuidance,
  mapMessage,
  mapNotification,
  mapPayment,
  mapPet,
  mapPreferences,
  mapReminder,
  mapSymptomCheck,
  mapTracking,
  mapUser,
  mapVaccination,
} from './mappers';
import { mergeGuidance } from '../data/offlineGuides';
import { rememberChatPeerName } from '../utils/chatPeerNameCache';

type AuthPayload = { user: Record<string, unknown>; token: string | null; message?: string };

export const authApi = {
  async login(email: string, password: string): Promise<User> {
    const data = await apiRequest<AuthPayload>('/auth/login', {
      auth: false,
      body: { email: email.trim().toLowerCase(), password },
    });
    if (!data.token) throw new Error(data.message ?? 'Sign-in was refused.');
    await setToken(data.token);
    return mapUser(data.user);
  },

  async register(input: RegistrationInput): Promise<{ user: User; awaitingApproval: boolean }> {
    const data = await apiRequest<AuthPayload>('/auth/register', {
      auth: false,
      body: {
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        password: input.password,
        phone: input.phone?.trim(),
        role: input.role ?? 'owner',
      },
    });
    const user = mapUser(data.user);
    if (data.token) await setToken(data.token);
    return { user, awaitingApproval: !data.token && user.role === 'vet' };
  },

  async me(): Promise<User> {
    return mapUser(await apiRequest<Record<string, unknown>>('/auth/me'));
  },

  async updateProfile(patch: Partial<User>): Promise<User> {
    return mapUser(
      await apiRequest<Record<string, unknown>>('/auth/me', { method: 'PATCH', body: patch }),
    );
  },

  async uploadAvatar(uri: string): Promise<User> {
    const form = new FormData();
    appendImage(form, uri);
    return mapUser(await apiRequest<Record<string, unknown>>('/auth/me/avatar', { method: 'POST', form }));
  },

  async forgotPassword(email: string): Promise<{ message: string; code?: string }> {
    return apiRequest('/auth/forgot-password', {
      auth: false,
      body: { email: email.trim().toLowerCase() },
    });
  },

  async verifyResetCode(email: string, code: string): Promise<void> {
    await apiRequest('/auth/verify-reset-code', {
      auth: false,
      body: { email: email.trim().toLowerCase(), code },
    });
  },

  async resetPassword(email: string, code: string, password: string): Promise<void> {
    await apiRequest('/auth/reset-password', {
      auth: false,
      body: { email: email.trim().toLowerCase(), code, password },
    });
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await apiRequest('/auth/change-password', {
      body: { currentPassword, newPassword },
    });
  },

  async logout(): Promise<void> {
    await setToken(null);
  },
};

function petBody(pet: Partial<Pet>) {
  return {
    name: pet.name,
    species: pet.species,
    breed: pet.breed,
    sex: pet.sex,
    birthDate: pet.birthDate,
    weightKg: pet.weightKg,
    color: pet.color,
    microchipId: pet.microchipId,
    notes: pet.notes,
  };
}

function isRemoteUri(uri?: string | number): boolean {
  return typeof uri === 'string' && (uri.startsWith('http://') || uri.startsWith('https://'));
}

function isLocalPhoto(uri?: string | number): uri is string {
  return typeof uri === 'string' && uri.length > 0 && !isRemoteUri(uri);
}

export const petsApi = {
  listRaw: async () => apiList<Record<string, unknown>>('/pets'),
  list: async () => (await petsApi.listRaw()).map(mapPet),
  async save(pet: Pet): Promise<Pet> {
    const body = petBody(pet);
    const existing = pet.id && !pet.id.startsWith('pet-');

    if (isLocalPhoto(pet.image)) {
      const form = new FormData();
      Object.entries(body).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') form.append(key, String(value));
      });
      appendImage(form, pet.image);
      return mapPet(
        await apiRequest(existing ? `/pets/${pet.id}` : '/pets', {
          method: existing ? 'PATCH' : 'POST',
          form,
        }),
      );
    }

    return mapPet(
      await apiRequest(existing ? `/pets/${pet.id}` : '/pets', {
        method: existing ? 'PATCH' : 'POST',
        body,
      }),
    );
  },
  remove: (id: string) => apiRequest(`/pets/${id}`, { method: 'DELETE' }),
};

export const vetsApi = {
  list: async () =>
    (await apiList<Record<string, unknown>>('/vets')).map((raw) =>
      mapUser({
        ...raw,
        role: raw.role ?? 'vet',
        accountStatus: raw.accountStatus ?? 'active',
        // Directory endpoint only returns approved active vets.
        vetApprovalStatus: raw.vetApprovalStatus ?? 'approved',
      }),
    ),
};

export const remindersApi = {
  list: async () => (await apiList<Record<string, unknown>>('/reminders')).map(mapReminder),
  async save(item: Reminder): Promise<Reminder> {
    const body = {
      pet: item.petId,
      kind: item.kind,
      title: item.title,
      dueAt: item.dueAt,
      repeat: item.repeat,
      notes: item.notes,
      completedAt: item.completedAt,
    };
    if (item.id && !item.id.startsWith('reminder-')) {
      return mapReminder(await apiRequest(`/reminders/${item.id}`, { method: 'PATCH', body }));
    }
    return mapReminder(await apiRequest('/reminders', { body }));
  },
  remove: (id: string) => apiRequest(`/reminders/${id}`, { method: 'DELETE' }),
  complete: async (id: string) => {
    const data = await apiRequest<{ completed: Record<string, unknown>; next: Record<string, unknown> | null }>(
      `/reminders/${id}/complete`,
    );
    return {
      completed: mapReminder(data.completed),
      next: data.next ? mapReminder(data.next) : null,
    };
  },
};

export const vaccinationsApi = {
  list: async () => (await apiList<Record<string, unknown>>('/vaccinations')).map(mapVaccination),
  async save(item: Vaccination): Promise<Vaccination> {
    const body = {
      pet: item.petId,
      vaccine: item.vaccine,
      administeredAt: item.administeredAt,
      nextDueAt: item.nextDueAt,
      veterinarian: item.veterinarian,
      clinic: item.clinic,
      batchNumber: item.batchNumber,
    };
    if (item.id && !item.id.startsWith('vax-')) {
      return mapVaccination(await apiRequest(`/vaccinations/${item.id}`, { method: 'PATCH', body }));
    }
    return mapVaccination(await apiRequest('/vaccinations', { body }));
  },
  remove: (id: string) => apiRequest(`/vaccinations/${id}`, { method: 'DELETE' }),
};

export const dietPlansApi = {
  list: async () => (await apiList<Record<string, unknown>>('/diet-plans')).map(mapDietPlan),
  async save(item: DietPlan): Promise<DietPlan> {
    const body = {
      pet: item.petId,
      title: item.title,
      dailyCalories: item.dailyCalories,
      waterMl: item.waterMl,
      items: item.items.map(({ name, amount, time, notes }) => ({ name, amount, time, notes })),
      active: item.active,
    };
    if (item.id && !item.id.startsWith('diet-')) {
      return mapDietPlan(await apiRequest(`/diet-plans/${item.id}`, { method: 'PATCH', body }));
    }
    return mapDietPlan(await apiRequest('/diet-plans', { body }));
  },
};

export const trackingApi = {
  list: async () => (await apiList<Record<string, unknown>>('/tracking')).map(mapTracking),
  async save(item: TrackingEntry): Promise<TrackingEntry> {
    const body = {
      pet: item.petId,
      kind: item.kind,
      value: item.value,
      unit: item.unit,
      recordedAt: item.recordedAt,
      note: item.note,
    };
    if (item.id && !item.id.startsWith('track-')) {
      return mapTracking(await apiRequest(`/tracking/${item.id}`, { method: 'PATCH', body }));
    }
    return mapTracking(await apiRequest('/tracking', { body }));
  },
};

export const symptomsApi = {
  list: async () => (await apiList<Record<string, unknown>>('/symptom-checks')).map(mapSymptomCheck),
  async create(item: Omit<SymptomCheck, 'id' | 'summary' | 'urgency' | 'guidanceIds' | 'createdAt'> & Partial<SymptomCheck>) {
    return mapSymptomCheck(
      await apiRequest('/symptom-checks', {
        body: { pet: item.petId, answers: item.answers },
      }),
    );
  },
};

export const consultationsApi = {
  listRaw: async () => apiList<Record<string, unknown>>('/consultations'),
  list: async () => (await consultationsApi.listRaw()).map(mapConsultation),
  async getRaw(id: string) {
    return apiRequest<Record<string, unknown>>(`/consultations/${id}`);
  },
  async get(id: string) {
    return mapConsultation(await consultationsApi.getRaw(id));
  },
  async create(input: { petId: string; vetId: string; reason: string; scheduledAt?: string }) {
    return mapConsultation(
      await apiRequest('/consultations', {
        body: {
          pet: input.petId,
          vet: input.vetId,
          reason: input.reason,
          scheduledAt: input.scheduledAt,
        },
      }),
    );
  },
  async updateStatus(id: string, status: Consultation['status']) {
    return mapConsultation(
      await apiRequest(`/consultations/${id}/status`, { method: 'PATCH', body: { status } }),
    );
  },
  async saveReport(id: string, report: string) {
    return mapConsultation(
      await apiRequest(`/consultations/${id}/report`, { method: 'PATCH', body: { report } }),
    );
  },
  async listMessages(consultationId: string) {
    return (await apiList<Record<string, unknown>>(`/consultations/${consultationId}/messages`)).map(
      mapMessage,
    );
  },
  async sendMessage(consultationId: string, body: string): Promise<ChatMessage> {
    return mapMessage(
      await apiRequest(`/consultations/${consultationId}/messages`, { body: { body } }),
    );
  },
};

export const paymentsApi = {
  list: async () => (await apiList<Record<string, unknown>>('/payments')).map(mapPayment),
  async create(input: {
    consultationId?: string;
    amountCents: number;
    methodLabel: string;
    currency?: string;
  }) {
    return mapPayment(
      await apiRequest('/payments', {
        body: {
          consultation: input.consultationId,
          amountCents: input.amountCents,
          methodLabel: input.methodLabel,
          currency: input.currency ?? 'PKR',
        },
      }),
    );
  },
  async setStatus(id: string, status: Payment['status']) {
    return mapPayment(
      await apiRequest(`/payments/${id}/status`, { method: 'PATCH', body: { status } }),
    );
  },
};

export const alertsApi = {
  list: async () => (await apiList<Record<string, unknown>>('/alerts')).map(mapAlert),
  markRead: (id: string) => apiRequest(`/alerts/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => apiRequest('/alerts/read-all'),
};

export const notificationsApi = {
  list: async () => (await apiList<Record<string, unknown>>('/notifications')).map(mapNotification),
  preferences: async () => mapPreferences(await apiRequest('/notifications/preferences')),
  savePreferences: async (value: NotificationPreferences) =>
    mapPreferences(
      await apiRequest('/notifications/preferences', {
        method: 'PATCH',
        body: {
          push: value.push,
          email: value.email,
          sms: value.sms,
          reminders: value.reminders,
          healthAlerts: value.healthAlerts,
          chatMessages: value.chatMessages,
          marketing: value.marketing,
        },
      }),
    ),
  registerPushToken: (token: string) =>
    apiRequest('/notifications/push-token', { method: 'POST', body: { token } }),
  unregisterPushToken: (token: string) =>
    apiRequest('/notifications/push-token', { method: 'DELETE', body: { token } }),
  markRead: (id: string) => apiRequest(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => apiRequest('/notifications/read-all'),
};

export const guidanceApi = {
  list: async () => (await apiList<Record<string, unknown>>('/guidance', { auth: false })).map(mapGuidance),
  async save(item: GuidanceArticle): Promise<GuidanceArticle> {
    const body = {
      category: item.category,
      title: item.title,
      summary: item.summary,
      body: item.body,
      species: item.species,
      emergency: item.emergency,
    };
    if (item.id && !item.id.startsWith('guide-')) {
      return mapGuidance(await apiRequest(`/guidance/${item.id}`, { method: 'PATCH', body }));
    }
    return mapGuidance(await apiRequest('/guidance', { body }));
  },
  remove: (id: string) => apiRequest(`/guidance/${id}`, { method: 'DELETE' }),
};

export const adminApi = {
  listUsers: async (query?: { role?: UserRole; q?: string }) =>
    (await apiList<Record<string, unknown>>('/admin/users', { query })).map(mapUser),
  setUserStatus: async (id: string, accountStatus: 'active' | 'suspended') =>
    mapUser(await apiRequest(`/admin/users/${id}/status`, { method: 'PATCH', body: { accountStatus } })),
  listVetApprovals: async () =>
    (await apiList<Record<string, unknown>>('/admin/vet-approvals')).map(mapUser),
  setVetApproval: async (id: string, status: 'approved' | 'rejected') =>
    mapUser(await apiRequest(`/admin/vet-approvals/${id}`, { method: 'PATCH', body: { status } })),
  getSettings: async () => apiRequest<SystemSettings>('/admin/settings'),
  saveSettings: async (value: SystemSettings) =>
    apiRequest<SystemSettings>('/admin/settings', { method: 'PATCH', body: value }),
};

/** Pull every collection the signed-in role can see into the AppData shape screens already use. */
export async function bootstrapAppData(role: UserRole): Promise<AppData> {
  const [
    petRows,
    reminders,
    vaccinations,
    dietPlans,
    tracking,
    symptomChecks,
    consultationRows,
    payments,
    alerts,
    notifications,
    preferences,
    guidance,
    vets,
  ] = await Promise.all([
    petsApi.listRaw().catch(() => [] as Record<string, unknown>[]),
    remindersApi.list().catch(() => [] as Reminder[]),
    vaccinationsApi.list().catch(() => [] as Vaccination[]),
    dietPlansApi.list().catch(() => [] as DietPlan[]),
    trackingApi.list().catch(() => [] as TrackingEntry[]),
    symptomsApi.list().catch(() => [] as SymptomCheck[]),
    consultationsApi.listRaw().catch(() => [] as Record<string, unknown>[]),
    paymentsApi.list().catch(() => [] as Payment[]),
    alertsApi.list().catch(() => [] as ReturnType<typeof mapAlert>[]),
    notificationsApi.list().catch(() => [] as AppData['notifications']),
    notificationsApi.preferences().catch(() => null),
    guidanceApi.list().catch(() => [] as GuidanceArticle[]),
    vetsApi.list().catch(() => [] as User[]),
  ]);

  const pets = petRows.map(mapPet);
  const consultations = consultationRows.map(mapConsultation);
  consultations.forEach((item) => {
    if (item.ownerName) rememberChatPeerName(item.id, 'owner', item.ownerName);
    if (item.vetName) rememberChatPeerName(item.id, 'vet', item.vetName);
  });

  const messagesNested = await Promise.all(
    consultations.map((item) => consultationsApi.listMessages(item.id).catch(() => [] as ChatMessage[])),
  );

  let users: User[] = [...vets];
  let mergedPets = [...pets];
  let systemSettings: SystemSettings = {
    adminNotifications: true,
    vetApplications: true,
    maintenanceMode: false,
  };

  if (role === 'admin') {
    const [adminUsers, settings] = await Promise.all([
      adminApi.listUsers().catch(() => [] as User[]),
      adminApi.getSettings().catch(() => systemSettings),
    ]);
    users = adminUsers;
    systemSettings = settings;
  }

  const me = await authApi.me().catch(() => null);
  if (me && !users.some((user) => user.id === me.id)) users = [me, ...users];

  // Join owners/pets/vets embedded on consultation + pet rows so vet screens can resolve names.
  const mergeUser = (candidate: User) => {
    if (!candidate.id) return;
    const index = users.findIndex((user) => user.id === candidate.id);
    if (index >= 0) {
      if (!users[index].name && candidate.name) users[index] = { ...users[index], ...candidate };
    } else {
      users.push(candidate);
    }
  };

  petRows.forEach((row) => {
    if (row.owner && typeof row.owner === 'object') {
      mergeUser(mapUser({ ...(row.owner as Record<string, unknown>), role: 'owner' }));
    }
  });

  consultationRows.forEach((row) => {
    if (row.owner && typeof row.owner === 'object') {
      mergeUser(mapUser({ ...(row.owner as Record<string, unknown>), role: 'owner' }));
    }
    if (row.vet && typeof row.vet === 'object') {
      mergeUser(
        mapUser({
          ...(row.vet as Record<string, unknown>),
          role: 'vet',
          vetApprovalStatus: 'approved',
          accountStatus: 'active',
        }),
      );
    }
    if (row.pet && typeof row.pet === 'object') {
      const pet = mapPet(row.pet as Record<string, unknown>);
      if (pet.id && !mergedPets.some((item) => item.id === pet.id)) mergedPets.push(pet);
      const petOwner = (row.pet as Record<string, unknown>).owner;
      if (petOwner && typeof petOwner === 'object') {
        mergeUser(mapUser({ ...(petOwner as Record<string, unknown>), role: 'owner' }));
      }
    }
  });

  consultations.forEach((item) => {
    if (!users.some((user) => user.id === item.vetId)) {
      const vet = vets.find((candidate) => candidate.id === item.vetId);
      if (vet) users.push(vet);
    }
  });

  messagesNested.flat().forEach((message) => {
    if (message.senderId && message.senderName && !users.some((user) => user.id === message.senderId)) {
      users.push({
        id: message.senderId,
        role: 'owner',
        name: message.senderName,
        email: '',
        accountStatus: 'active',
        createdAt: new Date().toISOString(),
      });
    }
  });

  return {
    ...emptyAppData(systemSettings),
    users,
    pets: mergedPets,
    reminders,
    vaccinations,
    dietPlans,
    tracking,
    symptomChecks,
    consultations,
    messages: messagesNested.flat(),
    payments,
    alerts,
    notifications,
    notificationPreferences: preferences ? [preferences] : [],
    guidance: mergeGuidance(guidance),
  };
}

export { getToken, setToken, API_BASE } from './client';

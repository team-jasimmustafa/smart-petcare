import type {
  AppData,
  ChatMessage,
  Consultation,
  DietPlan,
  GuidanceArticle,
  NotificationEvent,
  NotificationPreferences,
  Payment,
  Pet,
  PetAlert,
  Reminder,
  SymptomCheck,
  SystemSettings,
  TrackingEntry,
  User,
  Vaccination,
} from '../types';

function asId(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (typeof value === 'object') {
    const record = value as { id?: unknown; _id?: unknown; toString?: () => string };
    if (record.id != null && (typeof record.id === 'string' || typeof record.id === 'number')) {
      return String(record.id);
    }
    if (record._id != null) {
      if (typeof record._id === 'string' || typeof record._id === 'number') return String(record._id);
      if (typeof record._id === 'object') {
        const nested = record._id as { toString?: () => string };
        if (typeof nested.toString === 'function') {
          const text = nested.toString();
          if (text && text !== '[object Object]') return text;
        }
      }
    }
    if (typeof record.toString === 'function') {
      const text = record.toString();
      if (text && text !== '[object Object]') return text;
    }
  }
  return '';
}

type BackendImage = { url?: string; publicId?: string } | null | undefined;

function mapImage(image: BackendImage): string | undefined {
  return image?.url || undefined;
}

export function mapUser(raw: Record<string, unknown>): User {
  return {
    id: asId(raw.id ?? raw._id),
    role: (raw.role as User['role']) ?? 'owner',
    name: String(raw.name ?? ''),
    email: String(raw.email ?? ''),
    phone: raw.phone ? String(raw.phone) : undefined,
    avatar: mapImage(raw.avatar as BackendImage),
    clinicName: raw.clinicName ? String(raw.clinicName) : undefined,
    qualification: raw.qualification ? String(raw.qualification) : undefined,
    specialty: raw.specialty ? String(raw.specialty) : undefined,
    experienceYears: typeof raw.experienceYears === 'number' ? raw.experienceYears : undefined,
    consultationFeeCents:
      typeof raw.consultationFeeCents === 'number' ? raw.consultationFeeCents : undefined,
    accountStatus: (raw.accountStatus as User['accountStatus']) ?? 'active',
    vetApprovalStatus: raw.vetApprovalStatus as User['vetApprovalStatus'],
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
  };
}

export function mapPet(raw: Record<string, unknown>): Pet {
  return {
    id: asId(raw.id ?? raw._id),
    ownerId: asId(raw.owner),
    name: String(raw.name ?? ''),
    species: raw.species as Pet['species'],
    breed: raw.breed ? String(raw.breed) : undefined,
    sex: (raw.sex as Pet['sex']) ?? 'unknown',
    birthDate: raw.birthDate ? String(raw.birthDate).slice(0, 10) : undefined,
    weightKg: typeof raw.weightKg === 'number' ? raw.weightKg : undefined,
    image: mapImage(raw.image as BackendImage),
    color: raw.color ? String(raw.color) : undefined,
    microchipId: raw.microchipId ? String(raw.microchipId) : undefined,
    notes: raw.notes ? String(raw.notes) : undefined,
  };
}

/** When APIs populate `owner`, pull a display name without requiring a users lookup. */
export function nestedOwnerName(raw: Record<string, unknown>): string | undefined {
  return nestedName(raw.owner);
}

export function mapReminder(raw: Record<string, unknown>): Reminder {
  return {
    id: asId(raw.id ?? raw._id),
    petId: asId(raw.pet),
    kind: raw.kind as Reminder['kind'],
    title: String(raw.title ?? ''),
    dueAt: String(raw.dueAt ?? ''),
    repeat: raw.repeat as Reminder['repeat'],
    completedAt: raw.completedAt ? String(raw.completedAt) : undefined,
    notes: raw.notes ? String(raw.notes) : undefined,
  };
}

export function mapVaccination(raw: Record<string, unknown>): Vaccination {
  return {
    id: asId(raw.id ?? raw._id),
    petId: asId(raw.pet),
    vaccine: String(raw.vaccine ?? ''),
    administeredAt: String(raw.administeredAt ?? '').slice(0, 10),
    nextDueAt: raw.nextDueAt ? String(raw.nextDueAt).slice(0, 10) : undefined,
    veterinarian: raw.veterinarian ? String(raw.veterinarian) : undefined,
    clinic: raw.clinic ? String(raw.clinic) : undefined,
    batchNumber: raw.batchNumber ? String(raw.batchNumber) : undefined,
    status: raw.status as Vaccination['status'],
  };
}

export function mapDietPlan(raw: Record<string, unknown>): DietPlan {
  const items = Array.isArray(raw.items) ? raw.items : [];
  return {
    id: asId(raw.id ?? raw._id),
    petId: asId(raw.pet),
    title: String(raw.title ?? ''),
    dailyCalories: typeof raw.dailyCalories === 'number' ? raw.dailyCalories : undefined,
    waterMl: typeof raw.waterMl === 'number' ? raw.waterMl : undefined,
    items: items.map((item: Record<string, unknown>, index: number) => ({
      id: asId(item.id ?? item._id) || `meal-${index}`,
      name: String(item.name ?? ''),
      amount: String(item.amount ?? ''),
      time: String(item.time ?? ''),
      notes: item.notes ? String(item.notes) : undefined,
    })),
    active: Boolean(raw.active),
    updatedAt: String(raw.updatedAt ?? new Date().toISOString()),
  };
}

export function mapSymptomCheck(raw: Record<string, unknown>): SymptomCheck {
  const answers = Array.isArray(raw.answers) ? raw.answers : [];
  const guidance = Array.isArray(raw.guidance) ? raw.guidance : [];
  return {
    id: asId(raw.id ?? raw._id),
    petId: asId(raw.pet),
    answers: answers.map((item: Record<string, unknown>) => ({
      symptom: String(item.symptom ?? ''),
      present: Boolean(item.present),
      detail: item.detail ? String(item.detail) : undefined,
    })),
    summary: String(raw.summary ?? ''),
    urgency: raw.urgency as SymptomCheck['urgency'],
    guidanceIds: guidance.map((g) => asId(g)),
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
  };
}

function nestedName(value: unknown): string | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const name = String((value as { name?: unknown }).name ?? '').trim();
  return name || undefined;
}

/** Mongo ObjectIds must never be treated as a person's display name. */
function looksLikeObjectId(value: string): boolean {
  return /^[a-f\d]{24}$/i.test(value.trim());
}

function coerceName(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      // Skip raw ids like "68a1…" that used to appear in the chat header.
      if (!trimmed || looksLikeObjectId(trimmed)) continue;
      return trimmed;
    }
    const nested = nestedName(value);
    if (nested && !looksLikeObjectId(nested)) return nested;
  }
  return undefined;
}

export function mapConsultation(raw: Record<string, unknown>): Consultation {
  return {
    id: asId(raw.id ?? raw._id),
    ownerId: asId(raw.owner),
    ownerName: coerceName(raw.ownerName, raw.owner),
    petId: asId(raw.pet),
    vetId: asId(raw.vet),
    vetName: coerceName(raw.vetName, raw.vet),
    status: raw.status as Consultation['status'],
    reason: String(raw.reason ?? ''),
    scheduledAt: raw.scheduledAt ? String(raw.scheduledAt) : undefined,
    startedAt: raw.startedAt ? String(raw.startedAt) : undefined,
    completedAt: raw.completedAt ? String(raw.completedAt) : undefined,
    feeCents: typeof raw.feeCents === 'number' ? raw.feeCents : 0,
    report: raw.report ? String(raw.report) : undefined,
  };
}

export function mapMessage(raw: Record<string, unknown>): ChatMessage {
  const attachment = raw.attachment as { url?: string; name?: string; mimeType?: string } | undefined;
  return {
    id: asId(raw.id ?? raw._id),
    consultationId: asId(raw.consultation),
    senderId: asId(raw.sender),
    senderName: nestedName(raw.sender),
    body: String(raw.body ?? ''),
    sentAt: String(raw.sentAt ?? raw.createdAt ?? new Date().toISOString()),
    readAt: raw.readAt ? String(raw.readAt) : undefined,
    attachment: attachment?.url
      ? { name: attachment.name ?? 'attachment', uri: attachment.url, mimeType: attachment.mimeType }
      : undefined,
  };
}

export function mapPayment(raw: Record<string, unknown>): Payment {
  return {
    id: asId(raw.id ?? raw._id),
    userId: asId(raw.user),
    consultationId: raw.consultation ? asId(raw.consultation) : undefined,
    amountCents: typeof raw.amountCents === 'number' ? raw.amountCents : 0,
    currency: String(raw.currency ?? 'PKR'),
    methodLabel: String(raw.methodLabel ?? ''),
    status: raw.status as Payment['status'],
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
  };
}

export function mapAlert(raw: Record<string, unknown>): PetAlert {
  return {
    id: asId(raw.id ?? raw._id),
    ownerId: asId(raw.owner),
    petId: raw.pet ? asId(raw.pet) : undefined,
    title: String(raw.title ?? ''),
    message: String(raw.message ?? ''),
    severity: (raw.severity as PetAlert['severity']) ?? 'info',
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
    readAt: raw.readAt ? String(raw.readAt) : undefined,
  };
}

export function mapNotification(raw: Record<string, unknown>): NotificationEvent {
  return {
    id: asId(raw.id ?? raw._id),
    ownerId: asId(raw.owner),
    kind: raw.kind as NotificationEvent['kind'],
    title: String(raw.title ?? ''),
    message: String(raw.message ?? ''),
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
    readAt: raw.readAt ? String(raw.readAt) : undefined,
    petId: raw.pet ? asId(raw.pet) : undefined,
    reminderId: raw.reminder ? asId(raw.reminder) : undefined,
    consultationId: raw.consultation ? asId(raw.consultation) : undefined,
    paymentId: raw.payment ? asId(raw.payment) : undefined,
  };
}

export function mapPreferences(raw: Record<string, unknown>): NotificationPreferences {
  return {
    userId: asId(raw.user),
    push: raw.push !== false,
    email: raw.email !== false,
    sms: raw.sms !== false,
    reminders: raw.reminders !== false,
    healthAlerts: raw.healthAlerts !== false,
    chatMessages: raw.chatMessages !== false,
    marketing: Boolean(raw.marketing),
  };
}

export function mapGuidance(raw: Record<string, unknown>): GuidanceArticle {
  return {
    id: asId(raw.id ?? raw._id),
    category: raw.category as GuidanceArticle['category'],
    title: String(raw.title ?? ''),
    summary: String(raw.summary ?? ''),
    body: String(raw.body ?? ''),
    species: Array.isArray(raw.species) ? (raw.species as GuidanceArticle['species']) : undefined,
    emergency: Boolean(raw.emergency),
    image: mapImage(raw.image as BackendImage),
  };
}

export function mapTracking(raw: Record<string, unknown>): TrackingEntry {
  return {
    id: asId(raw.id ?? raw._id),
    petId: asId(raw.pet),
    kind: raw.kind as TrackingEntry['kind'],
    value: typeof raw.value === 'number' ? raw.value : 0,
    unit: String(raw.unit ?? ''),
    recordedAt: String(raw.recordedAt ?? raw.createdAt ?? new Date().toISOString()),
    note: raw.note ? String(raw.note) : undefined,
  };
}

export function emptyAppData(settings?: SystemSettings): AppData {
  return {
    users: [],
    pets: [],
    alerts: [],
    reminders: [],
    vaccinations: [],
    dietPlans: [],
    symptomChecks: [],
    consultations: [],
    messages: [],
    payments: [],
    notificationPreferences: [],
    notifications: [],
    notificationReadState: [],
    guidance: [],
    tracking: [],
    systemSettings: settings ?? {
      adminNotifications: true,
      vetApplications: true,
      maintenanceMode: false,
    },
  };
}

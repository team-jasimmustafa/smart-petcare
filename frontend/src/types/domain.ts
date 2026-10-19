export type ID = string;
export type ISODate = string;
export type AssetRef = number | string;

export type UserRole = 'owner' | 'vet' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type VetApprovalStatus = 'pending' | 'approved' | 'rejected';
export interface User {
  id: ID;
  role: UserRole;
  name: string;
  email: string;
  phone?: string;
  avatar?: AssetRef;
  clinicName?: string;
  qualification?: string;
  specialty?: string;
  experienceYears?: number;
  consultationFeeCents?: number;
  accountStatus: AccountStatus;
  vetApprovalStatus?: VetApprovalStatus;
  createdAt: ISODate;
}

export type PetSpecies = 'dog' | 'cat' | 'bird' | 'rabbit' | 'other';
export type PetSex = 'male' | 'female' | 'unknown';
export interface Pet {
  id: ID;
  ownerId: ID;
  name: string;
  species: PetSpecies;
  breed?: string;
  sex: PetSex;
  birthDate?: ISODate;
  weightKg?: number;
  image?: AssetRef;
  color?: string;
  microchipId?: string;
  notes?: string;
}

export type AlertSeverity = 'info' | 'warning' | 'critical';
export interface PetAlert {
  id: ID;
  ownerId: ID;
  petId?: ID;
  title: string;
  message: string;
  severity: AlertSeverity;
  createdAt: ISODate;
  readAt?: ISODate;
}

export type ReminderKind =
  | 'vaccination'
  | 'medication'
  | 'appointment'
  | 'grooming'
  | 'feeding'
  | 'other';
export interface Reminder {
  id: ID;
  petId: ID;
  kind: ReminderKind;
  title: string;
  dueAt: ISODate;
  repeat?: 'daily' | 'weekly' | 'monthly' | 'yearly';
  completedAt?: ISODate;
  notes?: string;
}

export interface Vaccination {
  id: ID;
  petId: ID;
  vaccine: string;
  administeredAt: ISODate;
  nextDueAt?: ISODate;
  veterinarian?: string;
  clinic?: string;
  batchNumber?: string;
  status: 'completed' | 'due' | 'overdue';
}

export interface DietItem {
  id: ID;
  name: string;
  amount: string;
  time: string;
  notes?: string;
}
export interface DietPlan {
  id: ID;
  petId: ID;
  title: string;
  dailyCalories?: number;
  waterMl?: number;
  items: DietItem[];
  active: boolean;
  updatedAt: ISODate;
}

export type SymptomUrgency = 'low' | 'medium' | 'high' | 'emergency';
export interface SymptomAnswer {
  symptom: string;
  present: boolean;
  detail?: string;
}
export interface SymptomCheck {
  id: ID;
  petId: ID;
  answers: SymptomAnswer[];
  summary: string;
  urgency: SymptomUrgency;
  guidanceIds: ID[];
  createdAt: ISODate;
}

export type ConsultationStatus = 'requested' | 'scheduled' | 'active' | 'completed' | 'cancelled';
export interface Consultation {
  id: ID;
  ownerId: ID;
  /** Display name when API populates the owner. */
  ownerName?: string;
  petId: ID;
  vetId: ID;
  /** Display name when API populates the vet. */
  vetName?: string;
  status: ConsultationStatus;
  reason: string;
  scheduledAt?: ISODate;
  startedAt?: ISODate;
  completedAt?: ISODate;
  feeCents: number;
  report?: string;
}
export interface ChatMessage {
  id: ID;
  consultationId: ID;
  senderId: ID;
  /** Present when API populates the sender. */
  senderName?: string;
  body: string;
  sentAt: ISODate;
  readAt?: ISODate;
  attachment?: { name: string; uri: string; mimeType?: string };
}

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded';
export interface Payment {
  id: ID;
  userId: ID;
  consultationId?: ID;
  amountCents: number;
  currency: string;
  methodLabel: string;
  status: PaymentStatus;
  createdAt: ISODate;
}

export interface NotificationPreferences {
  userId: ID;
  push: boolean;
  email: boolean;
  sms: boolean;
  reminders: boolean;
  healthAlerts: boolean;
  chatMessages: boolean;
  marketing: boolean;
}

export type NotificationEventKind = 'health' | 'reminder' | 'consultation' | 'payment';
export interface NotificationEvent {
  id: ID;
  ownerId: ID;
  kind: NotificationEventKind;
  title: string;
  message: string;
  createdAt: ISODate;
  readAt?: ISODate;
  petId?: ID;
  reminderId?: ID;
  consultationId?: ID;
  paymentId?: ID;
}

export interface NotificationReadState {
  userId: ID;
  notificationId: ID;
  readAt: ISODate;
}

export interface SystemSettings {
  adminNotifications: boolean;
  vetApplications: boolean;
  maintenanceMode: boolean;
}

export type GuidanceCategory =
  | 'emergency'
  | 'first-aid'
  | 'pet-care'
  | 'vaccination'
  | 'nutrition'
  | 'wellness'
  | 'medication'
  | 'behavior';
export interface GuidanceArticle {
  id: ID;
  category: GuidanceCategory;
  title: string;
  summary: string;
  body: string;
  species?: PetSpecies[];
  emergency?: boolean;
  image?: AssetRef;
  bundled?: boolean;
  severity?: 'low' | 'high' | 'critical';
  signs?: string[];
  steps?: string[];
  hazards?: string[];
  whenToSeekVet?: string;
}

export type TrackingKind = 'weight' | 'activity' | 'water' | 'food' | 'medication' | 'mood';
export interface TrackingEntry {
  id: ID;
  petId: ID;
  kind: TrackingKind;
  value: number;
  unit: string;
  recordedAt: ISODate;
  note?: string;
}

export interface AppData {
  users: User[];
  pets: Pet[];
  alerts: PetAlert[];
  reminders: Reminder[];
  vaccinations: Vaccination[];
  dietPlans: DietPlan[];
  symptomChecks: SymptomCheck[];
  consultations: Consultation[];
  messages: ChatMessage[];
  payments: Payment[];
  notificationPreferences: NotificationPreferences[];
  notifications: NotificationEvent[];
  notificationReadState: NotificationReadState[];
  guidance: GuidanceArticle[];
  tracking: TrackingEntry[];
  systemSettings: SystemSettings;
}

export interface Session {
  userId: ID;
  issuedAt: ISODate;
}

export interface RegistrationInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role?: UserRole;
}

import type { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  OTPVerification: { identifier: string; hintCode?: string };
  NewPassword: { identifier: string; code: string };
};

export type OwnerTabParamList = {
  Home: undefined;
  Pets: undefined;
  Alerts: undefined;
  Profile: undefined;
};

export type OwnerStackParamList = {
  OwnerTabs: NavigatorScreenParams<OwnerTabParamList> | undefined;
  AddPet: undefined;
  PetDetails: { petId: string };
  EditPet: { petId: string };
  HealthRecords: { petId: string };
  Vaccinations: { petId: string };
  VaccinationDetails: { vaccinationId: string; petId?: string };
  AddVaccination: { petId: string; vaccinationId?: string };
  Reminders: { petId?: string };
  ReminderDetails: { reminderId: string };
  AddReminder: { petId?: string; reminderId?: string };
  DietPlan: { petId: string };
  DietRequest: { petId: string };
  DietDetails: { planId: string };
  SymptomChecker: { petId?: string };
  SymptomResult: { checkId: string };
  Consultations: undefined;
  VetDirectory: undefined;
  VetProfile: { vetId: string };
  BookConsultation: { vetId?: string; petId?: string };
  BookingConfirmation: { consultationId: string };
  ConsultationDetails: { consultationId: string };
  Chat: { consultationId: string };
  Payments: undefined;
  Checkout: { consultationId?: string };
  PaymentDetails: { paymentId: string };
  Guidance: undefined;
  GuidanceArticle: { articleId: string };
  Tracking: { petId: string };
  LiveLocation: { petId: string };
  LocationHistory: { petId: string };
  SafeZones: { petId: string };
  ActivityMap: { petId: string };
  Notifications: undefined;
  NotificationSettings: undefined;
  EditProfile: undefined;
  ChangePassword: undefined;
  HelpSupport: undefined;
  FAQs: undefined;
  ContactSupport: undefined;
  ReportIssue: undefined;
  Feedback: undefined;
  PrivacyPolicy: undefined;
  AboutUs: undefined;
};

export type VetStackParamList = {
  VetDashboard: undefined;
  Appointments: undefined;
  AppointmentDetails: { consultationId: string };
  Patients: undefined;
  PatientDetails: { petId: string };
  PatientHealthRecords: { petId: string };
  VetChat: { consultationId: string };
  ConsultationReport: { consultationId: string };
  VetProfile: undefined;
  EditVetProfile: undefined;
  VetNotifications: undefined;
};

export type AdminStackParamList = {
  AdminDashboard: undefined;
  UserManagement: { role?: 'owner' | 'vet' | 'admin' };
  UserDetails: { userId: string };
  VetApprovals: undefined;
  VetApprovalDetails: { vetId: string };
  PaymentManagement: undefined;
  AdminPaymentDetails: { paymentId: string };
  ContentManagement: undefined;
  GuidanceEditor: { articleId?: string };
  Reports: undefined;
  ReportDetails: { reportId: string };
  SystemSettings: undefined;
  AdminProfile: undefined;
};

export type RootStackParamList = {
  Onboarding: undefined;
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
  Owner: NavigatorScreenParams<OwnerStackParamList> | undefined;
  Vet: NavigatorScreenParams<VetStackParamList> | undefined;
  Admin: NavigatorScreenParams<AdminStackParamList> | undefined;
  SessionExpired: undefined;
  LogoutConfirmation: undefined;
  LogoutSuccess: undefined;
};

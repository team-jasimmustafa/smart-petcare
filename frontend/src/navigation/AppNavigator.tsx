import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  NavigationContainer,
  type NavigationContainerRef,
  type Theme,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { PushNotificationBridge } from '../components/PushNotificationBridge';
import { SplashScreen } from '../screens/SplashScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { LoginScreen } from '../screens/LoginScreen';
import {
  ForgotPasswordScreen,
  NewPasswordScreen,
  OTPVerificationScreen,
  RegisterScreen,
} from '../screens/AuthScreens';
import {
  AdminDashboardScreen,
  AdminPaymentDetailsScreen,
  AdminProfileScreen,
  ContentManagementScreen,
  GuidanceEditorScreen,
  PaymentManagementScreen,
  ReportDetailsScreen,
  ReportsScreen,
  SystemSettingsScreen,
  UserDetailsScreen,
  UserManagementScreen,
  VetApprovalDetailsScreen,
  VetApprovalsScreen,
} from '../screens/admin';
import {
  AboutUsScreen,
  ActivityMapScreen,
  AddPetScreen,
  BookingConfirmationScreen,
  BookConsultationScreen,
  ChangePasswordScreen,
  ChatScreen,
  CheckoutScreen,
  ConsultationDetailsScreen,
  ConsultationsScreen,
  ContactSupportScreen,
  DietDetailsScreen,
  DietPlanScreen,
  DietRequestScreen,
  EditPetScreen,
  EditProfileScreen,
  FAQsScreen,
  FeedbackScreen,
  HealthRecordsScreen,
  HelpSupportScreen,
  GuidanceArticleScreen,
  GuidanceScreen,
  LiveLocationScreen,
  LocationHistoryScreen,
  NotificationsScreen,
  NotificationSettingsScreen,
  OwnerAlertsScreen,
  OwnerHomeScreen,
  OwnerPetsScreen,
  OwnerProfileScreen,
  PaymentDetailsScreen,
  PaymentsScreen,
  PetDetailsScreen,
  PrivacyPolicyScreen,
  ReminderDetailsScreen,
  ReminderFormScreen,
  RemindersScreen,
  ReportIssueScreen,
  SafeZonesScreen,
  SymptomCheckerScreen,
  SymptomResultScreen,
  VaccinationDetailsScreen,
  VaccinationFormScreen,
  VaccinationsScreen,
  TrackingScreen,
  VetDirectoryScreen,
  VetProfileScreen,
} from '../screens/owner';
import {
  AppointmentDetailsScreen,
  AppointmentsScreen,
  ConsultationReportScreen,
  EditVetProfileScreen,
  PatientDetailsScreen,
  PatientHealthRecordsScreen,
  PatientsScreen,
  VetChatScreen,
  VetClientChatScreen,
  VetDashboardScreen,
  VetNotificationsScreen,
  VetProfileScreen as VetAccountScreen,
} from '../screens/vet';
import {
  SessionExpiredScreen,
} from '../screens/SessionScreens';
import { useAuth } from '../contexts';
import { LogoutProvider, OfflineConnectionToast } from '../components';
import { colors, typography } from '../theme';
import type {
  AdminStackParamList,
  AdminTabParamList,
  AuthStackParamList,
  OwnerStackParamList,
  OwnerTabParamList,
  RootStackParamList,
  VetStackParamList,
  VetTabParamList,
} from './types';

const RootStack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const OwnerStack = createNativeStackNavigator<OwnerStackParamList>();
const OwnerTabs = createBottomTabNavigator<OwnerTabParamList>();
const VetStack = createNativeStackNavigator<VetStackParamList>();
const VetTabs = createBottomTabNavigator<VetTabParamList>();
const AdminStack = createNativeStackNavigator<AdminStackParamList>();
const AdminTabs = createBottomTabNavigator<AdminTabParamList>();

const navigationTheme: Theme = {
  dark: false,
  colors: {
    primary: colors.primary,
    background: colors.background,
    card: colors.white,
    text: colors.text,
    border: colors.border,
    notification: colors.error,
  },
  fonts: {
    regular: { fontFamily: 'Poppins_400Regular', fontWeight: '400' },
    medium: { fontFamily: 'Poppins_500Medium', fontWeight: '500' },
    bold: { fontFamily: 'Poppins_700Bold', fontWeight: '700' },
    heavy: { fontFamily: 'Poppins_700Bold', fontWeight: '700' },
  },
};

export function AppNavigator() {
  const { user, isLoading } = useAuth();
  const navigationRef = useRef<NavigationContainerRef<RootStackParamList>>(null);
  const [onboardingComplete, setOnboardingComplete] = useState<boolean | null>(null);
  const [splashFinished, setSplashFinished] = useState(false);
  const [sessionRestored, setSessionRestored] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('@smart-petcare/onboarding/v1')
      .then((value) => setOnboardingComplete(value === 'complete'))
      .catch(() => setOnboardingComplete(false));
  }, []);

  useEffect(() => {
    if (!isLoading) setSessionRestored(true);
  }, [isLoading]);

  const finishSplash = useCallback(() => setSplashFinished(true), []);

  if (!splashFinished || onboardingComplete === null || !sessionRestored) {
    return <SplashScreen onFinished={finishSplash} />;
  }

  const initialRoute = !onboardingComplete
    ? 'Onboarding'
    : user?.role === 'owner'
      ? 'Owner'
      : user?.role === 'vet'
        ? 'Vet'
        : user?.role === 'admin'
          ? 'Admin'
          : 'Auth';

  return (
    <NavigationContainer ref={navigationRef} theme={navigationTheme}>
      <LogoutProvider navigationRef={navigationRef}>
        <OfflineConnectionToast />
        <PushNotificationBridge navigationRef={navigationRef} />
        <RootStack.Navigator
          initialRouteName={initialRoute}
          screenOptions={{
            headerShown: false,
            animation: 'fade',
          }}
        >
          <RootStack.Screen name="Onboarding" component={OnboardingScreen} />
          <RootStack.Screen name="Auth" component={AuthNavigator} />
          <RootStack.Screen name="Owner" component={OwnerNavigator} />
          <RootStack.Screen name="Vet" component={VetNavigator} />
          <RootStack.Screen name="Admin" component={AdminNavigator} />
          <RootStack.Screen name="SessionExpired" component={SessionExpiredScreen} />
        </RootStack.Navigator>
      </LogoutProvider>
    </NavigationContainer>
  );
}

function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <AuthStack.Screen name="OTPVerification" component={OTPVerificationScreen} />
      <AuthStack.Screen name="NewPassword" component={NewPasswordScreen} />
    </AuthStack.Navigator>
  );
}

const tabIcons: Record<keyof OwnerTabParamList, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  Home: { active: 'home', inactive: 'home-outline' },
  Pets: { active: 'paw', inactive: 'paw-outline' },
  Alerts: { active: 'notifications', inactive: 'notifications-outline' },
  Profile: { active: 'person', inactive: 'person-outline' },
};

function OwnerTabNavigator() {
  return (
    <OwnerTabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { ...typography.caption, fontFamily: 'Poppins_500Medium' },
        tabBarStyle: { height: 64, paddingTop: 6, paddingBottom: 7, borderTopColor: colors.border },
        tabBarIcon: ({ color, size, focused }) => (
          <Ionicons name={focused ? tabIcons[route.name].active : tabIcons[route.name].inactive} size={size} color={color} />
        ),
      })}
    >
      <OwnerTabs.Screen name="Home" component={OwnerHomeScreen} />
      <OwnerTabs.Screen name="Pets" component={OwnerPetsScreen} />
      <OwnerTabs.Screen name="Alerts" component={OwnerAlertsScreen} />
      <OwnerTabs.Screen name="Profile" component={OwnerProfileScreen} />
    </OwnerTabs.Navigator>
  );
}

const stackOptions = {
  headerBackTitle: 'Back',
  headerTintColor: colors.primary,
  headerTitleStyle: { fontFamily: 'Poppins_600SemiBold' },
  headerShadowVisible: false,
  contentStyle: { backgroundColor: colors.background },
} as const;

function OwnerNavigator() {
  return (
    <OwnerStack.Navigator screenOptions={stackOptions}>
      <OwnerStack.Screen name="OwnerTabs" component={OwnerTabNavigator} options={{ headerShown: false }} />
      <OwnerStack.Screen name="AddPet" component={AddPetScreen} options={{ title: 'Add Pet' }} />
      <OwnerStack.Screen name="PetDetails" component={PetDetailsScreen} options={{ title: 'Pet Details' }} />
      <OwnerStack.Screen name="EditPet" component={EditPetScreen} options={{ title: 'Edit Pet' }} />
      <OwnerStack.Screen name="HealthRecords" component={HealthRecordsScreen} options={{ title: 'Health Records' }} />
      <OwnerStack.Screen name="Vaccinations" component={VaccinationsScreen} />
      <OwnerStack.Screen name="VaccinationDetails" component={VaccinationDetailsScreen} options={{ title: 'Vaccination Details' }} />
      <OwnerStack.Screen name="AddVaccination" component={VaccinationFormScreen} options={{ title: 'Vaccination Record' }} />
      <OwnerStack.Screen name="Reminders" component={RemindersScreen} />
      <OwnerStack.Screen name="ReminderDetails" component={ReminderDetailsScreen} options={{ title: 'Reminder Details' }} />
      <OwnerStack.Screen name="AddReminder" component={ReminderFormScreen} options={{ title: 'Reminder' }} />
      <OwnerStack.Screen name="DietPlan" component={DietPlanScreen} options={{ title: 'Diet Tracker' }} />
      <OwnerStack.Screen name="DietRequest" component={DietRequestScreen} options={{ title: 'Request Diet Plan' }} />
      <OwnerStack.Screen name="DietDetails" component={DietDetailsScreen} options={{ title: 'Diet Plan' }} />
      <OwnerStack.Screen name="SymptomChecker" component={SymptomCheckerScreen} options={{ title: 'Symptom Checker' }} />
      <OwnerStack.Screen name="SymptomResult" component={SymptomResultScreen} options={{ title: 'Symptom Result' }} />
      <OwnerStack.Screen name="Consultations" component={ConsultationsScreen} />
      <OwnerStack.Screen name="VetDirectory" component={VetDirectoryScreen} options={{ title: 'Find a Vet' }} />
      <OwnerStack.Screen name="VetProfile" component={VetProfileScreen} options={{ title: 'Vet Profile' }} />
      <OwnerStack.Screen name="BookConsultation" component={BookConsultationScreen} options={{ title: 'Book Consultation' }} />
      <OwnerStack.Screen name="BookingConfirmation" component={BookingConfirmationScreen} options={{ title: 'Booking Confirmation' }} />
      <OwnerStack.Screen name="ConsultationDetails" component={ConsultationDetailsScreen} options={{ title: 'Consultation Details' }} />
      <OwnerStack.Screen
        name="Chat"
        component={ChatScreen}
        options={({ route }) => {
          const title = route.params.peerName?.trim() || '';
          const isId = /^[a-f\d]{24}$/i.test(title);
          return { title: title && !isId ? title : 'Chat' };
        }}
      />
      <OwnerStack.Screen name="Payments" component={PaymentsScreen} />
      <OwnerStack.Screen name="Checkout" component={CheckoutScreen} />
      <OwnerStack.Screen name="PaymentDetails" component={PaymentDetailsScreen} options={{ title: 'Payment Details' }} />
      <OwnerStack.Screen name="Guidance" component={GuidanceScreen} />
      <OwnerStack.Screen name="GuidanceArticle" component={GuidanceArticleScreen} options={{ title: 'Care Guide' }} />
      <OwnerStack.Screen name="Tracking" component={TrackingScreen} />
      <OwnerStack.Screen name="LiveLocation" component={LiveLocationScreen} options={{ title: 'Live Location' }} />
      <OwnerStack.Screen name="LocationHistory" component={LocationHistoryScreen} options={{ title: 'Location History' }} />
      <OwnerStack.Screen name="SafeZones" component={SafeZonesScreen} options={{ title: 'Safe Zones' }} />
      <OwnerStack.Screen name="ActivityMap" component={ActivityMapScreen} options={{ title: 'Activity Map' }} />
      <OwnerStack.Screen name="Notifications" component={NotificationsScreen} />
      <OwnerStack.Screen name="NotificationSettings" component={NotificationSettingsScreen} options={{ title: 'Notification Settings' }} />
      <OwnerStack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: 'Profile & Settings' }} />
      <OwnerStack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: 'Change Password' }} />
      <OwnerStack.Screen name="HelpSupport" component={HelpSupportScreen} options={{ title: 'Help & Support' }} />
      <OwnerStack.Screen name="FAQs" component={FAQsScreen} options={{ title: 'FAQs' }} />
      <OwnerStack.Screen name="ContactSupport" component={ContactSupportScreen} options={{ title: 'Contact Support' }} />
      <OwnerStack.Screen name="ReportIssue" component={ReportIssueScreen} options={{ title: 'Report an Issue' }} />
      <OwnerStack.Screen name="Feedback" component={FeedbackScreen} options={{ title: 'Feedback' }} />
      <OwnerStack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} options={{ title: 'Privacy Policy' }} />
      <OwnerStack.Screen name="AboutUs" component={AboutUsScreen} options={{ title: 'About Us' }} />
    </OwnerStack.Navigator>
  );
}

const vetTabIcons: Record<keyof VetTabParamList, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  Home: { active: 'home', inactive: 'home-outline' },
  ClientChat: { active: 'chatbubbles', inactive: 'chatbubbles-outline' },
  Profile: { active: 'person', inactive: 'person-outline' },
};

function VetTabNavigator() {
  return (
    <VetTabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { ...typography.caption, fontFamily: 'Poppins_500Medium' },
        tabBarStyle: { height: 64, paddingTop: 6, paddingBottom: 7, borderTopColor: colors.border },
        tabBarIcon: ({ color, size, focused }) => (
          <Ionicons name={focused ? vetTabIcons[route.name].active : vetTabIcons[route.name].inactive} size={size} color={color} />
        ),
      })}
    >
      <VetTabs.Screen name="Home" component={VetDashboardScreen} />
      <VetTabs.Screen name="ClientChat" component={VetClientChatScreen} options={{ title: 'Client Chat' }} />
      <VetTabs.Screen name="Profile" component={VetAccountScreen} />
    </VetTabs.Navigator>
  );
}

function VetNavigator() {
  return (
    <VetStack.Navigator screenOptions={stackOptions}>
      <VetStack.Screen name="VetTabs" component={VetTabNavigator} options={{ headerShown: false }} />
      <VetStack.Screen name="Appointments" component={AppointmentsScreen} />
      <VetStack.Screen name="AppointmentDetails" component={AppointmentDetailsScreen} options={{ title: 'Appointment Details' }} />
      <VetStack.Screen name="Patients" component={PatientsScreen} />
      <VetStack.Screen name="PatientDetails" component={PatientDetailsScreen} options={{ title: 'Patient Details' }} />
      <VetStack.Screen name="PatientHealthRecords" component={PatientHealthRecordsScreen} options={{ title: 'Health Records' }} />
      <VetStack.Screen
        name="VetChat"
        component={VetChatScreen}
        options={({ route }) => {
          const title = route.params.peerName?.trim() || '';
          const isId = /^[a-f\d]{24}$/i.test(title);
          return { title: title && !isId ? title : 'Chat' };
        }}
      />
      <VetStack.Screen name="ConsultationReport" component={ConsultationReportScreen} options={{ title: 'Consultation Report' }} />
      <VetStack.Screen name="EditVetProfile" component={EditVetProfileScreen} options={{ title: 'Edit Profile' }} />
      <VetStack.Screen name="VetNotifications" component={VetNotificationsScreen} options={{ title: 'Notifications' }} />
    </VetStack.Navigator>
  );
}

const adminTabIcons: Record<keyof AdminTabParamList, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  Home: { active: 'home', inactive: 'home-outline' },
  Users: { active: 'people', inactive: 'people-outline' },
  Settings: { active: 'settings', inactive: 'settings-outline' },
};

function AdminTabNavigator() {
  return (
    <AdminTabs.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { ...typography.caption, fontFamily: 'Poppins_500Medium' },
        tabBarStyle: { height: 64, paddingTop: 6, paddingBottom: 7, borderTopColor: colors.border },
        tabBarIcon: ({ color, size, focused }) => (
          <Ionicons name={focused ? adminTabIcons[route.name].active : adminTabIcons[route.name].inactive} size={size} color={color} />
        ),
      })}
    >
      <AdminTabs.Screen name="Home" component={AdminDashboardScreen} />
      <AdminTabs.Screen name="Users" component={UserManagementScreen} />
      <AdminTabs.Screen name="Settings" component={SystemSettingsScreen} />
    </AdminTabs.Navigator>
  );
}

function AdminNavigator() {
  return (
    <AdminStack.Navigator screenOptions={stackOptions}>
      <AdminStack.Screen name="AdminTabs" component={AdminTabNavigator} options={{ headerShown: false }} />
      <AdminStack.Screen name="UserDetails" component={UserDetailsScreen} options={{ title: 'User Details' }} />
      <AdminStack.Screen name="VetApprovals" component={VetApprovalsScreen} options={{ title: 'Vet Approvals' }} />
      <AdminStack.Screen name="VetApprovalDetails" component={VetApprovalDetailsScreen} options={{ title: 'Vet Application' }} />
      <AdminStack.Screen name="PaymentManagement" component={PaymentManagementScreen} options={{ title: 'Payment Management' }} />
      <AdminStack.Screen name="AdminPaymentDetails" component={AdminPaymentDetailsScreen} options={{ title: 'Payment Details' }} />
      <AdminStack.Screen name="ContentManagement" component={ContentManagementScreen} options={{ title: 'Content Management' }} />
      <AdminStack.Screen name="GuidanceEditor" component={GuidanceEditorScreen} options={{ title: 'Guidance Editor' }} />
      <AdminStack.Screen name="Reports" component={ReportsScreen} />
      <AdminStack.Screen name="ReportDetails" component={ReportDetailsScreen} options={{ title: 'Report Details' }} />
      <AdminStack.Screen name="AdminProfile" component={AdminProfileScreen} options={{ title: 'Admin Profile' }} />
    </AdminStack.Navigator>
  );
}

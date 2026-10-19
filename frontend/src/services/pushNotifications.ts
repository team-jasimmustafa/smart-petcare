import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { notificationsApi } from '../api';

export type PushPermissionStatus = 'undetermined' | 'granted' | 'denied' | 'unavailable';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

let cachedToken: string | null = null;

function projectId() {
  return (
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.eas?.projectId ??
    'fec7e529-af58-44f5-8976-6fa0bedeab5f'
  );
}

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'SmartPetCare',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#2F6B4F',
  });
}

export async function getPushPermissionStatus(): Promise<PushPermissionStatus> {
  if (Platform.OS === 'web') return 'unavailable';
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    if (status === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'unavailable';
  }
}

export async function registerForPushNotifications(): Promise<{
  status: PushPermissionStatus;
  token: string | null;
  message?: string;
}> {
  if (Platform.OS === 'web') {
    return { status: 'unavailable', token: null, message: 'Push is not available on web.' };
  }

  try {
    await ensureAndroidChannel();

    if (!Device.isDevice) {
      return {
        status: 'unavailable',
        token: null,
        message: 'Push notifications need a physical device (not an emulator).',
      };
    }

    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }

    if (status !== 'granted') {
      return {
        status: status === 'denied' ? 'denied' : 'undetermined',
        token: null,
        message: 'Notification permission was not granted.',
      };
    }

    const token = (
      await Notifications.getExpoPushTokenAsync({
        projectId: projectId(),
      })
    ).data;

    cachedToken = token;
    await notificationsApi.registerPushToken(token);
    return { status: 'granted', token };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not register for push notifications.';
    return { status: 'unavailable', token: null, message };
  }
}

export async function unregisterPushNotifications() {
  const token = cachedToken;
  cachedToken = null;
  if (!token) return;
  try {
    await notificationsApi.unregisterPushToken(token);
  } catch {
    // Logout should still succeed if the API is unreachable.
  }
}

export function addNotificationReceivedListener(
  listener: (notification: Notifications.Notification) => void,
) {
  return Notifications.addNotificationReceivedListener(listener);
}

export function addNotificationResponseListener(
  listener: (response: Notifications.NotificationResponse) => void,
) {
  return Notifications.addNotificationResponseReceivedListener(listener);
}

export type PushRouteHint = {
  consultationId?: string;
  paymentId?: string;
  reminderId?: string;
  petId?: string;
  kind?: string;
};

export function routeHintFromNotificationData(data: Record<string, unknown> | undefined): PushRouteHint {
  if (!data) return {};
  return {
    consultationId: typeof data.consultationId === 'string' ? data.consultationId : undefined,
    paymentId: typeof data.paymentId === 'string' ? data.paymentId : undefined,
    reminderId: typeof data.reminderId === 'string' ? data.reminderId : undefined,
    petId: typeof data.petId === 'string' ? data.petId : undefined,
    kind: typeof data.kind === 'string' ? data.kind : undefined,
  };
}

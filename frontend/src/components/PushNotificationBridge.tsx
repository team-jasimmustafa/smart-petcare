import { useEffect, useRef } from 'react';
import type { NavigationContainerRef } from '@react-navigation/native';
import { useAuth, useData } from '../contexts';
import type { RootStackParamList } from '../navigation/types';
import {
  addNotificationReceivedListener,
  addNotificationResponseListener,
  registerForPushNotifications,
  routeHintFromNotificationData,
  unregisterPushNotifications,
} from '../services/pushNotifications';

type RootParams = RootStackParamList;

function navigateInRole(
  nav: NavigationContainerRef<RootParams>,
  role: 'owner' | 'vet' | 'admin',
  screen: string,
  params?: object,
) {
  const stack = role === 'owner' ? 'Owner' : role === 'vet' ? 'Vet' : 'Admin';
  // Root stacks are loosely typed; cast keeps push deep-links workable without a full param map.
  (nav.navigate as (name: string, params?: object) => void)(stack, { screen, params });
}

/**
 * Registers the Expo push token after login and routes taps into the active role stack.
 */
export function PushNotificationBridge({
  navigationRef,
}: {
  navigationRef: React.RefObject<NavigationContainerRef<RootParams> | null>;
}) {
  const { user } = useAuth();
  const { reload } = useData();
  const registeredFor = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!user) {
        if (registeredFor.current) {
          await unregisterPushNotifications();
          registeredFor.current = null;
        }
        return;
      }

      if (registeredFor.current === user.id) return;
      const result = await registerForPushNotifications();
      if (!cancelled && result.token) registeredFor.current = user.id;
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    const received = addNotificationReceivedListener(() => {
      void reload();
    });

    const response = addNotificationResponseListener((event) => {
      const hint = routeHintFromNotificationData(
        event.notification.request.content.data as Record<string, unknown>,
      );
      const nav = navigationRef.current;
      if (!nav || !user || (user.role !== 'owner' && user.role !== 'vet')) return;

      void reload();

      if (user.role === 'owner') {
        if (hint.paymentId) navigateInRole(nav, 'owner', 'PaymentDetails', { paymentId: hint.paymentId });
        else if (hint.consultationId) {
          navigateInRole(nav, 'owner', 'ConsultationDetails', { consultationId: hint.consultationId });
        } else if (hint.reminderId) {
          navigateInRole(nav, 'owner', 'ReminderDetails', { reminderId: hint.reminderId });
        } else if (hint.petId) navigateInRole(nav, 'owner', 'HealthRecords', { petId: hint.petId });
        else navigateInRole(nav, 'owner', 'Notifications');
        return;
      }

      if (hint.consultationId) {
        navigateInRole(nav, 'vet', 'AppointmentDetails', { consultationId: hint.consultationId });
      } else {
        navigateInRole(nav, 'vet', 'VetNotifications');
      }
    });

    return () => {
      received.remove();
      response.remove();
    };
  }, [navigationRef, reload, user]);

  return null;
}

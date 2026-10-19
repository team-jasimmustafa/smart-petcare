import { useEffect, useRef } from 'react';
import { useToast } from './Toast';
import { useAuth } from '../contexts';
import { isInternetReachable } from '../services';

/**
 * After splash, any signed-in role is told once if the device has no internet.
 */
export function OfflineConnectionToast() {
  const { user } = useAuth();
  const toast = useToast();
  const announcedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!user) {
      announcedFor.current = null;
      return;
    }
    if (announcedFor.current === user.id) return;

    let cancelled = false;
    void (async () => {
      const online = await isInternetReachable();
      if (cancelled) return;
      announcedFor.current = user.id;
      if (!online) {
        toast.show({
          tone: 'warning',
          title: 'No internet connection',
          message:
            'You are not connected to the internet. Offline care guides still work; other features need a connection.',
          durationMs: 4500,
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [toast, user]);

  return null;
}

import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren, type RefObject } from 'react';
import type { NavigationContainerRef } from '@react-navigation/native';
import { ConfirmModal } from './Foundation';
import { useAuth } from '../contexts';
import type { RootStackParamList } from '../navigation/types';

type LogoutContextValue = {
  requestLogout: () => void;
};

const LogoutContext = createContext<LogoutContextValue | null>(null);

export function useLogout() {
  const value = useContext(LogoutContext);
  if (!value) throw new Error('useLogout must be used inside LogoutProvider.');
  return value;
}

export function LogoutProvider({
  children,
  navigationRef,
}: PropsWithChildren<{
  navigationRef: RefObject<NavigationContainerRef<RootStackParamList> | null>;
}>) {
  const { logout } = useAuth();
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  const requestLogout = useCallback(() => {
    setError(undefined);
    setVisible(true);
  }, []);

  const cancel = useCallback(() => {
    if (loading) return;
    setVisible(false);
    setError(undefined);
  }, [loading]);

  const confirm = useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      await logout();
      setVisible(false);
      navigationRef.current?.reset({ index: 0, routes: [{ name: 'Auth' }] });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not log out.');
    } finally {
      setLoading(false);
    }
  }, [logout, navigationRef]);

  const value = useMemo(() => ({ requestLogout }), [requestLogout]);

  return (
    <LogoutContext.Provider value={value}>
      {children}
      <ConfirmModal
        visible={visible}
        title="Log out?"
        message={error ?? 'You’ll need to sign in again to access your SmartPetCare account.'}
        confirmLabel="Yes, Log Out"
        destructive
        loading={loading}
        onConfirm={() => void confirm()}
        onCancel={cancel}
      />
    </LogoutContext.Provider>
  );
}

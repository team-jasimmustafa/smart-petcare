import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:5000';

export default function App() {
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>('loading');
  const [message, setMessage] = useState('Checking API…');

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/health`);
        const data = await res.json();
        if (!cancelled) {
          setStatus(res.ok ? 'ok' : 'error');
          setMessage(res.ok ? `API: ${data.status}` : 'API returned an error');
        }
      } catch {
        if (!cancelled) {
          setStatus('error');
          setMessage(`Cannot reach API at ${API_URL}`);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Smart PetCare</Text>
      <Text style={styles.subtitle}>AI-Powered Pet Health Management</Text>
      {status === 'loading' ? (
        <ActivityIndicator style={styles.loader} />
      ) : (
        <Text style={[styles.status, status === 'ok' ? styles.ok : styles.err]}>
          {message}
        </Text>
      )}
      <Text style={styles.hint}>{API_URL}</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F4EF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1C2B2D',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#5A6A6C',
    marginBottom: 24,
  },
  loader: {
    marginVertical: 12,
  },
  status: {
    fontSize: 16,
    marginBottom: 8,
  },
  ok: {
    color: '#2F6F4E',
  },
  err: {
    color: '#A33B2B',
  },
  hint: {
    marginTop: 16,
    fontSize: 12,
    color: '#8A9698',
  },
});

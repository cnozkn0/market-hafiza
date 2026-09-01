import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import { STORAGE_KEYS } from '@/constants/config';
import { getDatabase } from '@/db/client';
import { runMigrations } from '@/db/migrations';
import { useAppStore } from '@/store/appStore';

export function useBootstrap() {
  const setReady = useAppStore((s) => s.setReady);
  const setOnboardingComplete = useAppStore((s) => s.setOnboardingComplete);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const db = await getDatabase();
        await runMigrations(db);

        // Older builds used this flag for auto-seed; remove if still present.
        await AsyncStorage.removeItem('@market_hafizam/demo_seeded').catch(() => undefined);

        const onboarding = await AsyncStorage.getItem(STORAGE_KEYS.onboardingComplete);
        if (!cancelled) {
          setOnboardingComplete(onboarding === 'true');
        }

        if (!cancelled) {
          setReady(true);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Veritabanı başlatılamadı');
          setReady(true);
        }
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, [setOnboardingComplete, setReady]);

  return { error };
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import { STORAGE_KEYS } from '@/constants/config';
import { getDatabase } from '@/db/client';
import { runMigrations } from '@/db/migrations';
import { hasAnyReceipts, seedDemoData } from '@/db/seed';
import { useAppStore } from '@/store/appStore';

export function useBootstrap() {
  const setReady = useAppStore((s) => s.setReady);
  const setOnboardingComplete = useAppStore((s) => s.setOnboardingComplete);
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      try {
        const db = await getDatabase();
        await runMigrations(db);

        const onboarding = await AsyncStorage.getItem(STORAGE_KEYS.onboardingComplete);
        if (!cancelled) {
          setOnboardingComplete(onboarding === 'true');
        }

        const alreadySeeded = await AsyncStorage.getItem(STORAGE_KEYS.demoSeeded);
        const hasData = await hasAnyReceipts(db);

        if (!hasData && alreadySeeded !== 'true') {
          await seedDemoData(db);
          await AsyncStorage.setItem(STORAGE_KEYS.demoSeeded, 'true');
          bumpDataVersion();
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
  }, [bumpDataVersion, setOnboardingComplete, setReady]);

  return { error };
}

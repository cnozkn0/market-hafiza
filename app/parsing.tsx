import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { receiptParser } from '@/services/mockReceiptParser';
import { useAppStore } from '@/store/appStore';
import { createId } from '@/utils/id';
import { toCents } from '@/utils/money';
import { todayISO } from '@/utils/date';

export default function ParsingScreen() {
  const { uri } = useLocalSearchParams<{ uri: string }>();
  const router = useRouter();
  const setDraft = useAppStore((s) => s.setDraft);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function run() {
      try {
        const parsed = await receiptParser.parseFromImage(uri ?? '');
        const items = parsed.items.map((item) => ({
          localId: createId('local'),
          rawName: item.rawName,
          quantity: item.quantity || 1,
          totalPriceCents: toCents(item.totalPrice),
        }));

        const itemsTotal = items.reduce((sum, item) => sum + item.totalPriceCents, 0);
        setDraft({
          merchant: parsed.merchant ?? '',
          purchaseDate: parsed.date ?? todayISO(),
          totalAmountCents: parsed.total != null ? toCents(parsed.total) : itemsTotal,
          imageUri: uri ?? null,
          items,
        });
        router.replace('/receipt/review');
      } catch (error) {
        console.error(error);
        setDraft({
          merchant: '',
          purchaseDate: todayISO(),
          totalAmountCents: 0,
          imageUri: uri ?? null,
          items: [
            {
              localId: createId('local'),
              rawName: '',
              quantity: 1,
              totalPriceCents: 0,
            },
          ],
        });
        router.replace('/receipt/review');
      }
    }

    void run();
  }, [router, setDraft, uri]);

  return (
    <View style={styles.screen}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={styles.title}>Fiş okunuyor…</Text>
      <Text style={styles.subtitle}>Ürünler ve fiyatlar hazırlanıyor.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  title: {
    ...typography.heading,
    color: colors.text,
    marginTop: 8,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
});

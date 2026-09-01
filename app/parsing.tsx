import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';
import { receiptParser } from '@/services/receiptParser';
import { ReceiptParseError } from '@/services/parseReceiptValidation';
import { useAppStore } from '@/store/appStore';
import { createId } from '@/utils/id';
import { toCents, unitFromLineTotal } from '@/utils/money';
import { todayISO } from '@/utils/date';

const MANUAL_FALLBACK_MESSAGE =
  'Fiş otomatik olarak tam okunamadı. Bilgileri kontrol ederek devam edebilirsin.';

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
        const items = parsed.items.map((item) => {
          const quantity = item.quantity > 0 ? item.quantity : 1;
          const totalPriceCents = toCents(item.totalPrice);
          const unitPriceCents =
            item.unitPrice != null
              ? toCents(item.unitPrice)
              : unitFromLineTotal(quantity, totalPriceCents);

          return {
            localId: createId('local'),
            rawName: item.rawName,
            quantity,
            unitPriceCents,
            totalPriceCents,
          };
        });

        const itemsTotal = items.reduce((sum, item) => sum + item.totalPriceCents, 0);
        const empty = items.length === 0;
        setDraft({
          merchant: parsed.merchant ?? '',
          purchaseDate: parsed.date ?? todayISO(),
          totalAmountCents: parsed.total != null ? toCents(parsed.total) : itemsTotal,
          imageUri: uri ?? null,
          items: empty
            ? [
                {
                  localId: createId('local'),
                  rawName: '',
                  quantity: 1,
                  unitPriceCents: 0,
                  totalPriceCents: 0,
                },
              ]
            : items,
        });

        if (empty || parsed.validationWarnings?.includes('EMPTY_ITEMS')) {
          Alert.alert('Fiş okunamadı', MANUAL_FALLBACK_MESSAGE, [
            { text: 'Tamam', onPress: () => router.replace('/receipt/review') },
          ]);
          return;
        }

        router.replace('/receipt/review');
      } catch (error) {
        const message =
          error instanceof ReceiptParseError
            ? error.message
            : MANUAL_FALLBACK_MESSAGE;
        // Do not silently fall back to mock fixtures.
        if (__DEV__) {
          console.warn('[parsing]', error instanceof Error ? error.message : error);
        }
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
              unitPriceCents: 0,
              totalPriceCents: 0,
            },
          ],
        });
        Alert.alert('Fiş okunamadı', message, [
          {
            text: 'Tamam',
            onPress: () => router.replace('/receipt/review'),
          },
        ]);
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

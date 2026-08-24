import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { getDatabase } from '@/db/client';
import { deleteReceipt, getReceiptById } from '@/db/repositories/receipts';
import { useAppStore } from '@/store/appStore';
import type { ReceiptWithItems } from '@/types';
import { formatDateLong } from '@/utils/date';
import { formatMoney } from '@/utils/money';

export default function ReceiptDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dataVersion = useAppStore((s) => s.dataVersion);
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);
  const [receipt, setReceipt] = useState<ReceiptWithItems | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const db = await getDatabase();
      setReceipt(await getReceiptById(db, id));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const confirmDelete = () => {
    Alert.alert('Fişi sil', 'Bu fiş kalıcı olarak silinecek. Emin misin?', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            if (!id) return;
            const db = await getDatabase();
            await deleteReceipt(db, id);
            bumpDataVersion();
            router.replace('/(tabs)/receipts');
          })();
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Text style={styles.meta}>Yükleniyor…</Text>
      </View>
    );
  }

  if (!receipt) {
    return (
      <View style={[styles.screen, styles.centered, { paddingTop: insets.top }]}>
        <Text style={styles.empty}>Fiş bulunamadı.</Text>
        <Button title="Geri dön" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Geri">
          <FontAwesome name="chevron-left" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Fiş Detayı</Text>
        <Pressable onPress={confirmDelete} hitSlop={12} accessibilityLabel="Sil">
          <FontAwesome name="trash-o" size={18} color={colors.danger} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: insets.bottom + 120,
          gap: spacing.lg,
        }}
      >
        <View style={styles.heroCard}>
          <Text style={styles.merchant}>{receipt.merchant}</Text>
          <Text style={styles.meta}>{formatDateLong(receipt.purchaseDate)}</Text>
          <Text style={styles.bigMoney}>{formatMoney(receipt.totalAmountCents)}</Text>
          <Text style={styles.meta}>{receipt.itemCount} ürün</Text>
        </View>

        <Text style={styles.section}>Ürünler</Text>
        {receipt.items.map((item) => (
          <Pressable
            key={item.id}
            style={styles.itemRow}
            onPress={() => router.push(`/product/${item.productId}`)}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.itemName}>{item.displayName}</Text>
              <Text style={styles.meta}>
                {item.quantity} adet · birim {formatMoney(item.unitPriceCents)}
              </Text>
            </View>
            <Text style={styles.itemPrice}>{formatMoney(item.totalPriceCents)}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <Button
          title="Fişi Böl"
          onPress={() => router.push(`/receipt/split/${receipt.id}`)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.xl,
  },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.md,
  },
  title: {
    ...typography.heading,
    color: colors.text,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.xs,
  },
  merchant: {
    ...typography.section,
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  bigMoney: {
    ...typography.priceLarge,
    color: colors.text,
    marginTop: spacing.sm,
  },
  section: {
    ...typography.section,
    color: colors.text,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  itemName: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  itemPrice: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});

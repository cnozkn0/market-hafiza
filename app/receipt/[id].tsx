import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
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
import { layout, stackFooterInset } from '@/constants/layout';
import { getDatabase } from '@/db/client';
import { deleteReceipt, getReceiptById } from '@/db/repositories/receipts';
import {
  getPersistedSplitTotals,
  getSplitAssignments,
  listSplitPeople,
} from '@/db/repositories/splits';
import { useAppStore } from '@/store/appStore';
import type { ReceiptWithItems, SplitResult } from '@/types';
import { formatDateLong } from '@/utils/date';
import { formatMoney, formatQuantityInput } from '@/utils/money';

export default function ReceiptDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dataVersion = useAppStore((s) => s.dataVersion);
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);
  const [receipt, setReceipt] = useState<ReceiptWithItems | null>(null);
  const [splitTotals, setSplitTotals] = useState<SplitResult[]>([]);
  const [itemAssignees, setItemAssignees] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const db = await getDatabase();
      const loaded = await getReceiptById(db, id);
      setReceipt(loaded);

      if (!loaded) {
        setSplitTotals([]);
        setItemAssignees({});
        return;
      }

      const people = await listSplitPeople(db, id);
      const totals = await getPersistedSplitTotals(db, id);
      setSplitTotals(totals);

      if (people.length === 0 || totals.length === 0) {
        setItemAssignees({});
        return;
      }

      const personNames = new Map(people.map((person) => [person.id, person.name]));
      const assignments = await getSplitAssignments(
        db,
        id,
        loaded.items.map((item) => item.id),
        people.map((person) => person.id),
      );

      const labels: Record<string, string> = {};
      for (const item of loaded.items) {
        const assignment = assignments[item.id] ?? 'shared';
        labels[item.id] =
          assignment === 'shared'
            ? 'Ortak'
            : (personNames.get(assignment) ?? 'Ortak');
      }
      setItemAssignees(labels);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load, dataVersion]),
  );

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
      <View style={[styles.screen, styles.centered, { paddingTop: insets.top }]}>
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

  const hasSplit = splitTotals.length > 0;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={layout.hitSlop} accessibilityLabel="Geri" style={styles.iconBtn}>
          <FontAwesome name="chevron-left" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Fiş Detayı</Text>
        <Pressable onPress={confirmDelete} hitSlop={layout.hitSlop} accessibilityLabel="Sil" style={styles.iconBtn}>
          <FontAwesome name="trash-o" size={18} color={colors.danger} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: stackFooterInset(insets.bottom),
          gap: spacing.lg,
        }}
      >
        <View style={styles.heroCard}>
          <Text style={styles.merchant} numberOfLines={2}>{receipt.merchant}</Text>
          <Text style={styles.meta}>{formatDateLong(receipt.purchaseDate)}</Text>
          <Text style={styles.bigMoney}>{formatMoney(receipt.totalAmountCents)}</Text>
          <Text style={styles.meta}>{receipt.itemCount} ürün</Text>
        </View>

        {hasSplit ? (
          <View style={styles.splitCard}>
            <Text style={styles.section}>Bölüşüm</Text>
            {splitTotals.map((row) => (
              <View key={row.personId} style={styles.splitRow}>
                <Text style={styles.splitName}>{row.name}</Text>
                <Text style={styles.splitAmount}>{formatMoney(row.amountCents)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        <Text style={styles.section}>Ürünler</Text>
        {receipt.items.map((item) => (
          <Pressable
            key={item.id}
            style={styles.itemRow}
            onPress={() => router.push(`/product/${item.productId}`)}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.itemName} numberOfLines={2}>{item.displayName}</Text>
              <Text style={styles.meta}>
                {formatQuantityInput(item.quantity)} adet · birim {formatMoney(item.unitPriceCents)}
              </Text>
              {hasSplit && itemAssignees[item.id] ? (
                <Text style={styles.assignee}>{itemAssignees[item.id]}</Text>
              ) : null}
            </View>
            <Text style={styles.itemPrice}>{formatMoney(item.totalPriceCents)}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <Button
          title={hasSplit ? 'Bölüşümü Düzenle' : 'Fişi Böl'}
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
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    minHeight: layout.minTouchSize,
  },
  iconBtn: {
    width: layout.minTouchSize,
    height: layout.minTouchSize,
    alignItems: 'center',
    justifyContent: 'center',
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
  splitCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  section: {
    ...typography.section,
    color: colors.text,
  },
  splitRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  splitName: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  splitAmount: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchSize,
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
  assignee: {
    ...typography.captionMedium,
    color: colors.primary,
    marginTop: 2,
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

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChangeBadge } from '@/components/ui/ChangeBadge';
import { PriceSparkline } from '@/components/ui/PriceSparkline';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { getDatabase } from '@/db/client';
import { getProductHistory, getProductStats } from '@/db/repositories/memory';
import { useAppStore } from '@/store/appStore';
import type { ProductPurchaseHistory, ProductStats } from '@/types';
import { formatDateLong } from '@/utils/date';
import { formatMoney } from '@/utils/money';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dataVersion = useAppStore((s) => s.dataVersion);
  const [stats, setStats] = useState<ProductStats | null>(null);
  const [history, setHistory] = useState<ProductPurchaseHistory[]>([]);

  const load = useCallback(async () => {
    if (!id) return;
    const db = await getDatabase();
    const [productStats, productHistory] = await Promise.all([
      getProductStats(db, id),
      getProductHistory(db, id),
    ]);
    setStats(productStats);
    setHistory(productHistory);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  if (!stats) {
    return (
      <View style={[styles.screen, styles.centered, { paddingTop: insets.top }]}>
        <Text style={styles.meta}>Ürün bulunamadı.</Text>
      </View>
    );
  }

  const sparklineValues = history.map((h) => h.unitPriceCents);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <FontAwesome name="chevron-left" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {stats.displayName}
        </Text>
        <View style={{ width: 18 }} />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: insets.bottom + spacing.huge,
          gap: spacing.xxl,
        }}
      >
        <View style={styles.heroCard}>
          <Text style={styles.meta}>Son fiyat</Text>
          <Text style={styles.bigMoney}>{formatMoney(stats.lastPriceCents)}</Text>
          <ChangeBadge percent={stats.changePercent} size="md" />
          <Text style={styles.meta}>{stats.purchaseCount} kez alındı</Text>
        </View>

        <View style={styles.statsGrid}>
          <Stat label="En düşük" value={formatMoney(stats.minPriceCents)} />
          <Stat label="En yüksek" value={formatMoney(stats.maxPriceCents)} />
          <Stat label="Ortalama" value={formatMoney(stats.avgPriceCents)} />
        </View>

        <View>
          <Text style={styles.section}>Fiyat geçmişi</Text>
          <PriceSparkline values={sparklineValues} />
        </View>

        <View>
          <Text style={styles.section}>Alış geçmişi</Text>
          {history.map((row) => (
            <Pressable
              key={row.receiptItemId}
              style={styles.historyRow}
              onPress={() => router.push(`/receipt/${row.receiptId}`)}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.historyMerchant}>{row.merchant}</Text>
                <Text style={styles.meta}>{formatDateLong(row.purchaseDate)}</Text>
                <Text style={styles.meta}>{row.quantity} adet</Text>
              </View>
              <Text style={styles.historyPrice}>{formatMoney(row.unitPriceCents)}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.meta}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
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
    padding: spacing.xl,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.md,
    gap: spacing.md,
  },
  title: {
    ...typography.heading,
    color: colors.text,
    flex: 1,
    textAlign: 'center',
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  bigMoney: {
    ...typography.priceLarge,
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.xs,
  },
  statValue: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  section: {
    ...typography.section,
    color: colors.text,
    marginBottom: spacing.md,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  historyMerchant: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  historyPrice: {
    ...typography.price,
    color: colors.text,
  },
});

import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';

import { EmptyState } from '@/components/ui/EmptyState';
import { colors, spacing, typography } from '@/constants/theme';
import { tabContentInset } from '@/constants/layout';
import { getDatabase } from '@/db/client';
import { getInflationSummary } from '@/db/repositories/inflation';
import { useAppStore } from '@/store/appStore';
import type { InflationSummary } from '@/types';
import { formatMoney } from '@/utils/money';
import { formatSignedPercent } from '@/utils/percentage';

export default function InflationScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const router = useRouter();
  const dataVersion = useAppStore((s) => s.dataVersion);
  const [summary, setSummary] = useState<InflationSummary | null>(null);

  const load = useCallback(async () => {
    const db = await getDatabase();
    setSummary(await getInflationSummary(db));
  }, []);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const hasData = (summary?.comparableProductCount ?? 0) > 0;

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{
        paddingTop: insets.top + spacing.lg,
        paddingBottom: tabContentInset(tabBarHeight),
        paddingHorizontal: spacing.xl,
        gap: spacing.xxl,
      }}
    >
      <View>
        <Text style={styles.title}>Enflasyonum</Text>
        <Text style={styles.subtitle}>Aldığın ürünlerin fiyat değişimi</Text>
      </View>

      {!hasData || !summary ? (
        <EmptyState
          title="Biraz veri biriktirelim"
          description="Kişisel fiyat değişimini hesaplayabilmek için aynı ürünlerden zaman içerisinde birkaç kez satın alman gerekiyor."
        />
      ) : (
        <>
          <View>
            <Text style={styles.hero}>{formatSignedPercent(summary.overallChangePercent)}</Text>
            <Text style={styles.meta}>{summary.lookbackLabel}</Text>
          </View>

          <View style={styles.block}>
            <Text style={styles.section}>Seni en çok etkileyenler</Text>
            {summary.topMovers.map((mover, index) => (
              <Pressable
                key={mover.productId}
                style={styles.moverRow}
                onPress={() => router.push(`/product/${mover.productId}`)}
              >
                <Text style={styles.moverIndex}>{index + 1}.</Text>
                <Text style={styles.moverName} numberOfLines={2}>{mover.displayName}</Text>
                <Text
                  style={[
                    styles.moverChange,
                    mover.changePercent > 0 ? styles.up : styles.down,
                  ]}
                >
                  {formatSignedPercent(mover.changePercent)}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.block}>
            <Text style={styles.section}>Fiyat artışlarının tahmini etkisi</Text>
            {summary.estimatedImpactCents == null ? (
              <Text style={styles.placeholder}>
                Birkaç alışveriş daha eklediğinde fiyat artışlarının sana etkisini burada
                göstereceğiz.
              </Text>
            ) : (
              <>
                <Text style={styles.impact}>
                  {summary.estimatedImpactCents >= 0 ? '+' : ''}
                  {formatMoney(Math.abs(summary.estimatedImpactCents))}
                </Text>
                <Text style={styles.placeholder}>
                  {summary.estimatedImpactCents >= 0
                    ? `Bu dönem benzer ürünleri eski fiyatlarından alabilseydin yaklaşık ${formatMoney(summary.estimatedImpactCents)} daha az ödeyecektin.`
                    : `Bu dönem benzer ürünlerde yaklaşık ${formatMoney(Math.abs(summary.estimatedImpactCents))} tasarruf etmiş görünüyorsun.`}
                </Text>
              </>
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  hero: {
    ...typography.priceLarge,
    fontSize: 40,
    lineHeight: 46,
    color: colors.text,
  },
  meta: {
    ...typography.callout,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  block: {
    gap: spacing.md,
  },
  section: {
    ...typography.section,
    color: colors.text,
  },
  moverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  moverIndex: {
    ...typography.body,
    color: colors.textTertiary,
    width: 24,
  },
  moverName: {
    ...typography.body,
    color: colors.text,
    flex: 1,
  },
  moverChange: {
    ...typography.bodyMedium,
  },
  up: {
    color: colors.danger,
  },
  down: {
    color: colors.success,
  },
  impact: {
    ...typography.priceLarge,
    color: colors.text,
  },
  placeholder: {
    ...typography.callout,
    color: colors.textSecondary,
  },
});

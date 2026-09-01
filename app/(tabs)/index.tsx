import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';

import { ChangeBadge } from '@/components/ui/ChangeBadge';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { tabContentInset } from '@/constants/layout';
import { getDatabase } from '@/db/client';
import {
  getMonthlyPersonalInflation,
  getPriceChangeHighlights,
  getRecentPurchases,
} from '@/db/repositories/memory';
import { getLatestReceipt } from '@/db/repositories/receipts';
import { useAppStore } from '@/store/appStore';
import type { PriceChangeHighlight, ProductMemoryRow, ReceiptWithItems } from '@/types';
import { daysAgoLabel, formatDateLong } from '@/utils/date';
import { formatMoney } from '@/utils/money';
import { formatSignedPercent } from '@/utils/percentage';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const router = useRouter();
  const dataVersion = useAppStore((s) => s.dataVersion);
  const [latest, setLatest] = useState<ReceiptWithItems | null>(null);
  const [highlights, setHighlights] = useState<PriceChangeHighlight[]>([]);
  const [recent, setRecent] = useState<ProductMemoryRow[]>([]);
  const [monthlyChange, setMonthlyChange] = useState<number | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const db = await getDatabase();
    const [latestReceipt, priceHighlights, recentItems, inflation] = await Promise.all([
      getLatestReceipt(db),
      getPriceChangeHighlights(db),
      getRecentPurchases(db),
      getMonthlyPersonalInflation(db),
    ]);
    setLatest(latestReceipt);
    setHighlights(priceHighlights);
    setRecent(recentItems);
    setMonthlyChange(inflation);
  }, []);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.lg, paddingBottom: tabContentInset(tabBarHeight) },
      ]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello}>Merhaba</Text>
          <Text style={styles.tagline}>
            Aldıklarının fiyatlarını senin için hatırlıyorum.
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ayarlar"
          hitSlop={8}
          onPress={() => router.push('/settings')}
          style={styles.settingsBtn}
        >
          <FontAwesome name="cog" size={18} color={colors.textSecondary} />
        </Pressable>
      </View>

      <View style={styles.section}>
        <SectionHeader title="Son alışveriş" />
        {latest ? (
          <Pressable
            style={styles.latestCard}
            onPress={() => router.push(`/receipt/${latest.id}`)}
          >
            <Text style={styles.merchant} numberOfLines={1}>{latest.merchant}</Text>
            <Text style={styles.meta}>{formatDateLong(latest.purchaseDate)}</Text>
            <Text style={styles.bigMoney}>{formatMoney(latest.totalAmountCents)}</Text>
            <Text style={styles.meta}>{latest.itemCount} ürün</Text>
            <Text style={styles.link}>Fişi Gör</Text>
          </Pressable>
        ) : (
          <Text style={styles.placeholder}>Henüz alışveriş yok. İlk fişini ekleyerek başla.</Text>
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader title="Dikkat çeken değişimler" />
        {highlights.length === 0 ? (
          <Text style={styles.placeholder}>
            Aynı ürünü birkaç kez alınca fiyat değişimlerini burada göstereceğiz.
          </Text>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
            {highlights.map((item) => (
              <Pressable
                key={item.productId}
                style={styles.highlightCard}
                onPress={() => router.push(`/product/${item.productId}`)}
              >
                <Text style={styles.highlightName} numberOfLines={2}>
                  {item.displayName}
                </Text>
                <Text style={styles.highlightPrice}>{formatMoney(item.lastPriceCents)}</Text>
                <ChangeBadge percent={item.changePercent} />
                <Text style={styles.highlightHint}>Son alışverişine göre</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader title="Son aldıkların" />
        {recent.length === 0 ? (
          <Text style={styles.placeholder}>Ürün geçmişin burada listelenecek.</Text>
        ) : (
          recent.map((item) => (
            <Pressable
              key={item.productId}
              style={styles.productRow}
              onPress={() => router.push(`/product/${item.productId}`)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.productName} numberOfLines={2}>{item.displayName}</Text>
                <Text style={styles.meta}>
                  {item.lastMerchant} · {daysAgoLabel(item.lastPurchaseDate)}
                </Text>
              </View>
              <Text style={styles.rowPrice}>{formatMoney(item.lastPriceCents)}</Text>
            </Pressable>
          ))
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader title="Bu ay" />
        <Text style={styles.subheading}>Kişisel fiyat değişimin</Text>
        {monthlyChange == null ? (
          <Text style={styles.placeholder}>
            Fiyat değişimini hesaplamak için biraz daha alışveriş verisine ihtiyacımız var.
          </Text>
        ) : (
          <Text style={styles.inflationValue}>{formatSignedPercent(monthlyChange)}</Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: spacing.xl,
    gap: spacing.xxl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  hello: {
    ...typography.title,
    color: colors.text,
  },
  tagline: {
    ...typography.body,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: spacing.sm,
  },
  latestCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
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
  link: {
    ...typography.bodyMedium,
    color: colors.primary,
    marginTop: spacing.md,
  },
  placeholder: {
    ...typography.callout,
    color: colors.textSecondary,
  },
  hRow: {
    gap: spacing.md,
    paddingRight: spacing.xl,
  },
  highlightCard: {
    width: 180,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  highlightName: {
    ...typography.bodyMedium,
    color: colors.text,
    minHeight: 44,
  },
  highlightPrice: {
    ...typography.price,
    color: colors.text,
  },
  highlightHint: {
    ...typography.caption,
    color: colors.textTertiary,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  productName: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  rowPrice: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  subheading: {
    ...typography.callout,
    color: colors.textSecondary,
  },
  inflationValue: {
    ...typography.priceLarge,
    color: colors.text,
    marginTop: spacing.sm,
  },
});

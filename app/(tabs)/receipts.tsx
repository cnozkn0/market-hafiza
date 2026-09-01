import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';

import { EmptyState } from '@/components/ui/EmptyState';
import { colors, spacing, typography } from '@/constants/theme';
import { tabContentInset } from '@/constants/layout';
import { getDatabase } from '@/db/client';
import { listReceipts } from '@/db/repositories/receipts';
import { useAppStore } from '@/store/appStore';
import type { ReceiptWithItems } from '@/types';
import { formatDateLong } from '@/utils/date';
import { formatMoney } from '@/utils/money';

export default function ReceiptsScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const router = useRouter();
  const dataVersion = useAppStore((s) => s.dataVersion);
  const [receipts, setReceipts] = useState<ReceiptWithItems[]>([]);

  const load = useCallback(async () => {
    const db = await getDatabase();
    setReceipts(await listReceipts(db));
  }, []);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.lg }]}>
      <Text style={styles.title}>Fişler</Text>
      <FlatList
        data={receipts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: tabContentInset(tabBarHeight),
          flexGrow: 1,
        }}
        ListEmptyComponent={
          <EmptyState
            title="Henüz fiş yok"
            description="Fişlerini ekledikçe geçmiş alışverişlerine buradan ulaşabilirsin."
          />
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => router.push(`/receipt/${item.id}`)}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.merchant} numberOfLines={1}>{item.merchant}</Text>
              <Text style={styles.meta}>{formatDateLong(item.purchaseDate)}</Text>
              <Text style={styles.meta}>{item.itemCount} ürün</Text>
            </View>
            <Text style={styles.total}>{formatMoney(item.totalAmountCents)}</Text>
          </Pressable>
        )}
      />
    </View>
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
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  merchant: {
    ...typography.section,
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  total: {
    ...typography.price,
    color: colors.text,
  },
});

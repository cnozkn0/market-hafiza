import { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';

import { ChangeBadge } from '@/components/ui/ChangeBadge';
import { EmptyState } from '@/components/ui/EmptyState';
import { TextField } from '@/components/ui/TextField';
import { colors, spacing, typography } from '@/constants/theme';
import { tabContentInset } from '@/constants/layout';
import { getDatabase } from '@/db/client';
import { listProductMemory } from '@/db/repositories/memory';
import { useAppStore } from '@/store/appStore';
import type { ProductMemoryRow } from '@/types';
import { formatDateShort } from '@/utils/date';
import { formatMoney } from '@/utils/money';

export default function MemoryScreen() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const router = useRouter();
  const dataVersion = useAppStore((s) => s.dataVersion);
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<ProductMemoryRow[]>([]);

  const load = useCallback(async (search?: string) => {
    const db = await getDatabase();
    const rows = await listProductMemory(db, search);
    setItems(rows);
  }, []);

  useEffect(() => {
    void load(query);
  }, [load, query, dataVersion]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.lg }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Hafızam</Text>
        <TextField
          placeholder="Ürün ara"
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
        />
      </View>

      <FlatList
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        data={items}
        keyExtractor={(item) => item.productId}
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: tabContentInset(tabBarHeight),
          flexGrow: 1,
        }}
        ListEmptyComponent={
          <EmptyState
            title="Hafızan henüz boş"
            description="İlk fişini eklediğinde aldığın ürünlerin fiyat geçmişini burada tutmaya başlayacağız. Ortadaki Fiş butonundan ekleyebilirsin."
          />
        }
        renderItem={({ item }) => (
          <Pressable
            style={styles.row}
            onPress={() => router.push(`/product/${item.productId}`)}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.name} numberOfLines={2}>{item.displayName}</Text>
              <Text style={styles.price}>{formatMoney(item.lastPriceCents)}</Text>
              <Text style={styles.meta}>
                {item.lastMerchant} · {item.purchaseCount} kez aldın
              </Text>
              <Text style={styles.meta}>Son alım: {formatDateShort(item.lastPurchaseDate)}</Text>
            </View>
            <ChangeBadge percent={item.changePercent} />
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
  header: {
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  title: {
    ...typography.title,
    color: colors.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    minHeight: 64,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  name: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  price: {
    ...typography.price,
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});

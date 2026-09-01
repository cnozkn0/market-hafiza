import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout } from '@/constants/layout';
import { colors, spacing, typography } from '@/constants/theme';
import { getDatabase } from '@/db/client';
import { getProductHistory } from '@/db/repositories/memory';
import { splitReceiptItemFromProduct } from '@/db/repositories/products';
import { useAppStore } from '@/store/appStore';
import type { ProductPurchaseHistory } from '@/types';
import { formatDateLong } from '@/utils/date';
import { hapticSuccess } from '@/utils/haptics';
import { formatMoney } from '@/utils/money';

export default function ProductSplitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);

  const [history, setHistory] = useState<ProductPurchaseHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const db = await getDatabase();
      setHistory(await getProductHistory(db, id));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmSplit = (row: ProductPurchaseHistory) => {
    if (history.length <= 1) {
      Alert.alert(
        'Ayrılamaz',
        'Bu ürünün tek kaydı var. Ayırmak için birden fazla alışveriş kaydı gerekir.',
      );
      return;
    }

    Alert.alert(
      'Yanlış eşleşmeyi ayır',
      `${formatDateLong(row.purchaseDate)} · ${row.merchant} kaydı ayrı bir ürün olacak.\n\nBu işlem geri alınamaz.`,
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Ayır',
          style: 'destructive',
          onPress: () => {
            void runSplit(row);
          },
        },
      ],
    );
  };

  const runSplit = async (row: ProductPurchaseHistory) => {
    setBusyId(row.receiptItemId);
    try {
      const db = await getDatabase();
      const { newProductId } = await splitReceiptItemFromProduct(
        db,
        row.receiptItemId,
      );
      bumpDataVersion();
      await hapticSuccess();
      router.replace(`/product/${newProductId}`);
    } catch (error) {
      const message =
        error instanceof Error && error.message.includes('only purchase')
          ? 'Bu ürünün tek kaydı ayrılamaz.'
          : 'Kayıt ayrılamadı.';
      Alert.alert('Hata', message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={layout.hitSlop}
          style={styles.iconBtn}
          accessibilityLabel="Geri"
        >
          <FontAwesome name="chevron-left" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          Yanlış eşleşmeyi ayır
        </Text>
        <View style={{ width: layout.minTouchSize }} />
      </View>

      <Text style={styles.hint}>
        Yanlışlıkla bu ürüne bağlanmış alışveriş kaydını seç. Seçilen kayıt yeni bir
        ürün olarak ayrılır.
      </Text>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
      ) : (
        <FlatList
          data={history}
          keyExtractor={(item) => item.receiptItemId}
          contentContainerStyle={{
            paddingHorizontal: spacing.xl,
            paddingBottom: insets.bottom + spacing.huge,
          }}
          ListEmptyComponent={
            <Text style={styles.empty}>Ayırılacak kayıt yok.</Text>
          }
          renderItem={({ item }) => (
            <Pressable
              style={styles.row}
              disabled={busyId != null}
              onPress={() => confirmSplit(item)}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.rowTitle}>{item.merchant}</Text>
                <Text style={styles.meta}>{formatDateLong(item.purchaseDate)}</Text>
                <Text style={styles.meta}>{item.quantity} adet</Text>
              </View>
              <Text style={styles.price}>{formatMoney(item.unitPriceCents)}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    gap: spacing.md,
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
    flex: 1,
    textAlign: 'center',
  },
  hint: {
    ...typography.body,
    color: colors.textSecondary,
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.lg,
  },
  empty: {
    ...typography.body,
    color: colors.textTertiary,
    textAlign: 'center',
    marginTop: spacing.xxl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    minHeight: layout.minTouchSize,
  },
  rowTitle: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  price: {
    ...typography.price,
    color: colors.text,
  },
});

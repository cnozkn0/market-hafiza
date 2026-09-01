import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { ChangeBadge } from '@/components/ui/ChangeBadge';
import { PriceSparkline } from '@/components/ui/PriceSparkline';
import { TextField } from '@/components/ui/TextField';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { layout } from '@/constants/layout';
import { getDatabase } from '@/db/client';
import { getProductHistory, getProductStats } from '@/db/repositories/memory';
import { renameProduct } from '@/db/repositories/products';
import { useAppStore } from '@/store/appStore';
import type { ProductPurchaseHistory, ProductStats } from '@/types';
import { formatDateLong } from '@/utils/date';
import { hapticSuccess } from '@/utils/haptics';
import { formatMoney } from '@/utils/money';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dataVersion = useAppStore((s) => s.dataVersion);
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);
  const [stats, setStats] = useState<ProductStats | null>(null);
  const [history, setHistory] = useState<ProductPurchaseHistory[]>([]);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renaming, setRenaming] = useState(false);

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

  const openEditMenu = () => {
    if (!stats || !id) return;
    Alert.alert('Ürünü düzenle', undefined, [
      {
        text: 'Ürün adını düzenle',
        onPress: () => {
          setRenameValue(stats.displayName);
          setRenameOpen(true);
        },
      },
      {
        text: 'Başka ürünle birleştir',
        onPress: () => router.push(`/product/merge?id=${id}`),
      },
      {
        text: 'Yanlış eşleşmeyi ayır',
        onPress: () => router.push(`/product/split?id=${id}`),
      },
      { text: 'İptal', style: 'cancel' },
    ]);
  };

  const saveRename = async () => {
    if (!id) return;
    const next = renameValue.trim();
    if (!next) {
      Alert.alert('Eksik bilgi', 'Ürün adı boş olamaz.');
      return;
    }
    setRenaming(true);
    try {
      const db = await getDatabase();
      await renameProduct(db, id, next);
      bumpDataVersion();
      await hapticSuccess();
      setRenameOpen(false);
    } catch {
      Alert.alert('Hata', 'Ürün adı güncellenemedi.');
    } finally {
      setRenaming(false);
    }
  };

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
        <Pressable
          onPress={() => router.back()}
          hitSlop={layout.hitSlop}
          style={styles.iconBtn}
          accessibilityLabel="Geri"
        >
          <FontAwesome name="chevron-left" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {stats.displayName}
        </Text>
        <Pressable
          onPress={openEditMenu}
          hitSlop={layout.hitSlop}
          style={styles.iconBtn}
          accessibilityLabel="Ürünü düzenle"
        >
          <FontAwesome name="ellipsis-v" size={18} color={colors.text} />
        </Pressable>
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
                <Text style={styles.historyMerchant} numberOfLines={1}>
                  {row.merchant}
                </Text>
                <Text style={styles.meta}>{formatDateLong(row.purchaseDate)}</Text>
                <Text style={styles.meta}>{row.quantity} adet</Text>
              </View>
              <Text style={styles.historyPrice}>
                {formatMoney(row.unitPriceCents)}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <Modal
        visible={renameOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRenameOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.section}>Ürün adını düzenle</Text>
            <TextField
              value={renameValue}
              onChangeText={setRenameValue}
              placeholder="Ürün adı"
              autoFocus
            />
            <View style={styles.modalActions}>
              <Button
                title="İptal"
                variant="ghost"
                onPress={() => setRenameOpen(false)}
                disabled={renaming}
                style={{ flex: 1 }}
              />
              <Button
                title="Kaydet"
                loading={renaming}
                onPress={() => {
                  void saveRename();
                }}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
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
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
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
    minHeight: layout.minTouchSize,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.lg,
  },
  modalActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
});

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

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { layout } from '@/constants/layout';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { getDatabase } from '@/db/client';
import {
  getProductById,
  listMergeCandidates,
  mergeProducts,
  type MergeCandidate,
} from '@/db/repositories/products';
import { useAppStore } from '@/store/appStore';
import { hapticSuccess } from '@/utils/haptics';

export default function ProductMergeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);

  const [sourceName, setSourceName] = useState('');
  const [search, setSearch] = useState('');
  const [candidates, setCandidates] = useState<MergeCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [merging, setMerging] = useState(false);
  const [selected, setSelected] = useState<MergeCandidate | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const db = await getDatabase();
      const product = await getProductById(db, id);
      setSourceName(product?.displayName ?? '');
      const rows = await listMergeCandidates(db, id, search);
      setCandidates(rows);
    } finally {
      setLoading(false);
    }
  }, [id, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmMerge = (target: MergeCandidate) => {
    Alert.alert(
      'Ürünleri birleştir',
      `"${sourceName}" ile "${target.displayName}" aynı ürün olarak kabul edilecek.\n\nFiyat geçmişleri birleştirilecek. Bu işlem geri alınamaz.`,
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Birleştir',
          style: 'destructive',
          onPress: () => {
            void runMerge(target);
          },
        },
      ],
    );
  };

  const runMerge = async (target: MergeCandidate) => {
    if (!id) return;
    setMerging(true);
    try {
      const db = await getDatabase();
      // Current product survives; selected product is absorbed.
      await mergeProducts(db, id, target.productId);
      bumpDataVersion();
      await hapticSuccess();
      router.replace(`/product/${id}`);
    } catch {
      Alert.alert('Hata', 'Ürünler birleştirilemedi.');
    } finally {
      setMerging(false);
      setSelected(null);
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
          Başka ürünle birleştir
        </Text>
        <View style={{ width: layout.minTouchSize }} />
      </View>

      <View style={styles.body}>
        <Text style={styles.hint}>
          “{sourceName || 'Bu ürün'}” ile birleştirmek istediğin ürünü seç.
        </Text>
        <TextField
          label="Ara"
          value={search}
          onChangeText={setSearch}
          placeholder="Ürün adı"
          autoCorrect={false}
          autoCapitalize="none"
        />

        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
        ) : (
          <FlatList
            data={candidates}
            keyExtractor={(item) => item.productId}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              paddingBottom: insets.bottom + spacing.huge,
              gap: spacing.sm,
            }}
            ListEmptyComponent={
              <Text style={styles.empty}>Eşleşen başka ürün yok.</Text>
            }
            renderItem={({ item }) => (
              <Pressable
                style={[
                  styles.row,
                  selected?.productId === item.productId && styles.rowSelected,
                ]}
                onPress={() => setSelected(item)}
                accessibilityRole="button"
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.rowTitle} numberOfLines={2}>
                    {item.displayName}
                  </Text>
                  <Text style={styles.meta}>{item.purchaseCount} kayıt</Text>
                </View>
                <FontAwesome
                  name={
                    selected?.productId === item.productId
                      ? 'check-circle'
                      : 'circle-o'
                  }
                  size={20}
                  color={
                    selected?.productId === item.productId
                      ? colors.primary
                      : colors.border
                  }
                />
              </Pressable>
            )}
          />
        )}
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        <Button
          title="Birleştir"
          loading={merging}
          disabled={!selected || merging}
          onPress={() => {
            if (selected) confirmMerge(selected);
          }}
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
  body: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  hint: {
    ...typography.body,
    color: colors.textSecondary,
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
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    minHeight: layout.minTouchSize,
  },
  rowSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  rowTitle: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  footer: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});

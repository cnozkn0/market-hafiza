import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FontAwesome from '@expo/vector-icons/FontAwesome';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { getDatabase } from '@/db/client';
import { saveReceiptFromDraft } from '@/db/repositories/receipts';
import { useAppStore } from '@/store/appStore';
import { createId } from '@/utils/id';
import { formatMoney, parseMoneyInput } from '@/utils/money';

export default function ReceiptReviewScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const draft = useAppStore((s) => s.draft);
  const setDraft = useAppStore((s) => s.setDraft);
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);
  const [saving, setSaving] = useState(false);

  const calculatedTotal = useMemo(
    () => (draft?.items ?? []).reduce((sum, item) => sum + item.totalPriceCents, 0),
    [draft?.items],
  );

  if (!draft) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Text style={styles.empty}>Düzenlenecek fiş bulunamadı.</Text>
        <Button title="Geri dön" onPress={() => router.back()} />
      </View>
    );
  }

  const mismatch = calculatedTotal !== draft.totalAmountCents;

  const updateItem = (
    localId: string,
    patch: Partial<{ rawName: string; quantity: number; totalPriceCents: number }>,
  ) => {
    setDraft({
      ...draft,
      items: draft.items.map((item) =>
        item.localId === localId ? { ...item, ...patch } : item,
      ),
    });
  };

  const removeItem = (localId: string) => {
    setDraft({
      ...draft,
      items: draft.items.filter((item) => item.localId !== localId),
    });
  };

  const addItem = () => {
    setDraft({
      ...draft,
      items: [
        ...draft.items,
        {
          localId: createId('local'),
          rawName: '',
          quantity: 1,
          totalPriceCents: 0,
        },
      ],
    });
  };

  const save = async () => {
    if (!draft.merchant.trim()) {
      Alert.alert('Eksik bilgi', 'Market adını gir.');
      return;
    }
    if (draft.items.length === 0) {
      Alert.alert('Eksik bilgi', 'En az bir ürün ekle.');
      return;
    }

    setSaving(true);
    try {
      const db = await getDatabase();
      const id = await saveReceiptFromDraft(db, draft);
      setDraft(null);
      bumpDataVersion();
      router.replace(`/receipt/${id}`);
    } catch (error) {
      console.error(error);
      Alert.alert('Hata', 'Fiş kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <FontAwesome name="chevron-left" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Fişi Kontrol Et</Text>
        <View style={{ width: 18 }} />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: insets.bottom + 120,
          gap: spacing.lg,
        }}
      >
        <TextField
          label="Market"
          value={draft.merchant}
          onChangeText={(merchant) => setDraft({ ...draft, merchant })}
          placeholder="Örn. Migros"
        />
        <TextField
          label="Tarih (YYYY-AA-GG)"
          value={draft.purchaseDate}
          onChangeText={(purchaseDate) => setDraft({ ...draft, purchaseDate })}
          placeholder="2026-08-23"
        />
        <TextField
          label="Toplam"
          value={formatMoney(draft.totalAmountCents, { withSymbol: false })}
          onChangeText={(value) => {
            const cents = parseMoneyInput(value);
            if (cents != null) setDraft({ ...draft, totalAmountCents: cents });
          }}
          keyboardType="decimal-pad"
        />

        <View style={styles.productsHeader}>
          <Text style={styles.section}>Ürünler</Text>
          <Pressable onPress={addItem}>
            <Text style={styles.link}>+ Ürün ekle</Text>
          </Pressable>
        </View>

        {draft.items.map((item) => (
          <View key={item.localId} style={styles.itemCard}>
            <TextField
              label="Ürün adı"
              value={item.rawName}
              onChangeText={(rawName) => updateItem(item.localId, { rawName })}
              placeholder="Ürün adı"
            />
            <View style={styles.row2}>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Adet"
                  value={String(item.quantity)}
                  onChangeText={(value) => {
                    const quantity = Number(value.replace(',', '.'));
                    if (!Number.isNaN(quantity) && quantity > 0) {
                      updateItem(item.localId, { quantity });
                    }
                  }}
                  keyboardType="decimal-pad"
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Fiyat"
                  value={formatMoney(item.totalPriceCents, { withSymbol: false })}
                  onChangeText={(value) => {
                    const cents = parseMoneyInput(value);
                    if (cents != null) {
                      updateItem(item.localId, { totalPriceCents: cents });
                    }
                  }}
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
            <Pressable onPress={() => removeItem(item.localId)}>
              <Text style={styles.delete}>Ürünü sil</Text>
            </Pressable>
          </View>
        ))}

        <View style={styles.totals}>
          <View style={styles.totalRow}>
            <Text style={styles.meta}>Hesaplanan toplam</Text>
            <Text style={styles.totalValue}>{formatMoney(calculatedTotal)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.meta}>Fiş toplamı</Text>
            <Text style={styles.totalValue}>{formatMoney(draft.totalAmountCents)}</Text>
          </View>
          {mismatch ? (
            <Text style={styles.warning}>Ürün toplamı ile fiş toplamı eşleşmiyor.</Text>
          ) : null}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <Button title="Fişi Kaydet" onPress={() => void save()} loading={saving} />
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
  section: {
    ...typography.section,
    color: colors.text,
  },
  productsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  link: {
    ...typography.bodyMedium,
    color: colors.primary,
  },
  itemCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  row2: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  delete: {
    ...typography.captionMedium,
    color: colors.danger,
  },
  totals: {
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  meta: {
    ...typography.body,
    color: colors.textSecondary,
  },
  totalValue: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  warning: {
    ...typography.caption,
    color: colors.warning,
    marginTop: spacing.sm,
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

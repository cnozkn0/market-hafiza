import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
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
import { layout } from '@/constants/layout';
import { getDatabase } from '@/db/client';
import { saveReceiptFromDraft } from '@/db/repositories/receipts';
import { useAppStore } from '@/store/appStore';
import type { EditableReceiptItem } from '@/types';
import { createId } from '@/utils/id';
import { hapticSuccess } from '@/utils/haptics';
import {
  formatMoney,
  formatMoneyInput,
  formatQuantityInput,
  lineTotalCents,
  parseMoneyInput,
  parseQuantityInput,
  unitFromLineTotal,
} from '@/utils/money';

type ItemTexts = {
  quantity: string;
  unitPrice: string;
  totalPrice: string;
};

function buildItemTexts(items: EditableReceiptItem[]): Record<string, ItemTexts> {
  const next: Record<string, ItemTexts> = {};
  for (const item of items) {
    next[item.localId] = {
      quantity: formatQuantityInput(item.quantity),
      unitPrice: formatMoneyInput(item.unitPriceCents),
      totalPrice: formatMoneyInput(item.totalPriceCents),
    };
  }
  return next;
}

export default function ReceiptReviewScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const draft = useAppStore((s) => s.draft);
  const setDraft = useAppStore((s) => s.setDraft);
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);
  const [saving, setSaving] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const [totalText, setTotalText] = useState(() =>
    draft ? formatMoneyInput(draft.totalAmountCents) : '',
  );
  const [itemTexts, setItemTexts] = useState<Record<string, ItemTexts>>(() =>
    draft ? buildItemTexts(draft.items) : {},
  );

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
  const footerPad = Math.max(insets.bottom, spacing.lg);
  const keyboardOffset = Platform.OS === 'ios' ? insets.top + 56 : 0;

  const patchItemTexts = (localId: string, patch: Partial<ItemTexts>) => {
    setItemTexts((prev) => ({
      ...prev,
      [localId]: {
        quantity: prev[localId]?.quantity ?? '',
        unitPrice: prev[localId]?.unitPrice ?? '',
        totalPrice: prev[localId]?.totalPrice ?? '',
        ...patch,
      },
    }));
  };

  const setItemInDraft = (localId: string, nextItem: EditableReceiptItem) => {
    setDraft({
      ...draft,
      items: draft.items.map((item) => (item.localId === localId ? nextItem : item)),
    });
  };

  const updateRawName = (localId: string, rawName: string) => {
    setDraft({
      ...draft,
      items: draft.items.map((item) =>
        item.localId === localId ? { ...item, rawName } : item,
      ),
    });
  };

  /**
   * Deterministic edit rules:
   * - quantity change → keep unit price, recompute total
   * - unit price change → keep quantity, recompute total
   * - total change → keep quantity, recompute unit price
   *
   * While typing, only sync derived sibling field texts; leave the active field alone.
   */
  const applyQuantity = (localId: string, quantity: number, options?: { formatActive?: boolean }) => {
    const current = draft.items.find((item) => item.localId === localId);
    if (!current) return;
    const unitPriceCents = Math.max(0, Math.round(current.unitPriceCents));
    const totalPriceCents = lineTotalCents(quantity, unitPriceCents);
    setItemInDraft(localId, {
      ...current,
      quantity,
      unitPriceCents,
      totalPriceCents,
    });
    patchItemTexts(localId, {
      ...(options?.formatActive ? { quantity: formatQuantityInput(quantity) } : {}),
      unitPrice: formatMoneyInput(unitPriceCents),
      totalPrice: formatMoneyInput(totalPriceCents),
    });
  };

  const applyUnitPrice = (
    localId: string,
    unitPriceCents: number,
    options?: { formatActive?: boolean },
  ) => {
    const current = draft.items.find((item) => item.localId === localId);
    if (!current) return;
    const quantity = current.quantity > 0 ? current.quantity : 1;
    const safeUnit = Math.max(0, Math.round(unitPriceCents));
    const totalPriceCents = lineTotalCents(quantity, safeUnit);
    setItemInDraft(localId, {
      ...current,
      quantity,
      unitPriceCents: safeUnit,
      totalPriceCents,
    });
    patchItemTexts(localId, {
      quantity: formatQuantityInput(quantity),
      ...(options?.formatActive ? { unitPrice: formatMoneyInput(safeUnit) } : {}),
      totalPrice: formatMoneyInput(totalPriceCents),
    });
  };

  const applyTotalPrice = (
    localId: string,
    totalPriceCents: number,
    options?: { formatActive?: boolean },
  ) => {
    const current = draft.items.find((item) => item.localId === localId);
    if (!current) return;
    const quantity = current.quantity > 0 ? current.quantity : 1;
    const safeTotal = Math.max(0, Math.round(totalPriceCents));
    const unitPriceCents = unitFromLineTotal(quantity, safeTotal);
    setItemInDraft(localId, {
      ...current,
      quantity,
      totalPriceCents: safeTotal,
      unitPriceCents,
    });
    patchItemTexts(localId, {
      quantity: formatQuantityInput(quantity),
      unitPrice: formatMoneyInput(unitPriceCents),
      ...(options?.formatActive ? { totalPrice: formatMoneyInput(safeTotal) } : {}),
    });
  };

  const removeItem = (localId: string) => {
    setDraft({
      ...draft,
      items: draft.items.filter((item) => item.localId !== localId),
    });
    setItemTexts((prev) => {
      const next = { ...prev };
      delete next[localId];
      return next;
    });
  };

  const addItem = () => {
    const localId = createId('local');
    setDraft({
      ...draft,
      items: [
        ...draft.items,
        {
          localId,
          rawName: '',
          quantity: 1,
          unitPriceCents: 0,
          totalPriceCents: 0,
        },
      ],
    });
    setItemTexts((prev) => ({
      ...prev,
      [localId]: { quantity: '1', unitPrice: '', totalPrice: '' },
    }));
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
  };

  const commitTotal = () => {
    const cents = parseMoneyInput(totalText);
    if (cents == null) {
      setTotalText(formatMoneyInput(draft.totalAmountCents));
      return;
    }
    setDraft({ ...draft, totalAmountCents: cents });
    setTotalText(formatMoneyInput(cents));
  };

  const commitQuantity = (localId: string) => {
    const current = draft.items.find((item) => item.localId === localId);
    if (!current) return;
    const text = itemTexts[localId]?.quantity ?? '';
    const quantity = parseQuantityInput(text);
    if (quantity == null) {
      patchItemTexts(localId, { quantity: formatQuantityInput(current.quantity) });
      return;
    }
    applyQuantity(localId, quantity, { formatActive: true });
  };

  const commitUnitPrice = (localId: string) => {
    const current = draft.items.find((item) => item.localId === localId);
    if (!current) return;
    const text = itemTexts[localId]?.unitPrice ?? '';
    const cents = parseMoneyInput(text);
    if (cents == null) {
      patchItemTexts(localId, { unitPrice: formatMoneyInput(current.unitPriceCents) });
      return;
    }
    applyUnitPrice(localId, cents, { formatActive: true });
  };

  const commitItemTotal = (localId: string) => {
    const current = draft.items.find((item) => item.localId === localId);
    if (!current) return;
    const text = itemTexts[localId]?.totalPrice ?? '';
    const cents = parseMoneyInput(text);
    if (cents == null) {
      patchItemTexts(localId, { totalPrice: formatMoneyInput(current.totalPriceCents) });
      return;
    }
    applyTotalPrice(localId, cents, { formatActive: true });
  };

  const save = async () => {
    const totalCents = parseMoneyInput(totalText);
    if (totalCents == null) {
      Alert.alert('Geçersiz tutar', 'Fiş toplamını kontrol et.');
      return;
    }

    const nextItems: EditableReceiptItem[] = [];
    for (const item of draft.items) {
      const texts = itemTexts[item.localId];
      const quantity = parseQuantityInput(texts?.quantity ?? '') ?? item.quantity;
      const unitFromText = parseMoneyInput(texts?.unitPrice ?? '');
      const totalFromText = parseMoneyInput(texts?.totalPrice ?? '');

      // Prefer committed draft values; fall back to parsing live text fields.
      let quantityFinal = quantity > 0 ? quantity : 1;
      let unitPriceCents = item.unitPriceCents;
      let totalPriceCents = item.totalPriceCents;

      if (unitFromText != null && totalFromText != null) {
        // Both edited: unit drives total (deterministic primary rule).
        unitPriceCents = unitFromText;
        totalPriceCents = lineTotalCents(quantityFinal, unitPriceCents);
      } else if (unitFromText != null) {
        unitPriceCents = unitFromText;
        totalPriceCents = lineTotalCents(quantityFinal, unitPriceCents);
      } else if (totalFromText != null) {
        totalPriceCents = totalFromText;
        unitPriceCents = unitFromLineTotal(quantityFinal, totalPriceCents);
      } else {
        totalPriceCents = lineTotalCents(quantityFinal, Math.max(0, Math.round(unitPriceCents)));
        unitPriceCents = Math.max(0, Math.round(unitPriceCents));
      }

      if (!Number.isFinite(totalPriceCents) || totalPriceCents < 0) {
        Alert.alert('Geçersiz tutar', 'Ürün fiyatlarını kontrol et.');
        return;
      }
      if (!Number.isFinite(unitPriceCents) || unitPriceCents < 0) {
        Alert.alert('Geçersiz tutar', 'Birim fiyatları kontrol et.');
        return;
      }

      nextItems.push({
        ...item,
        quantity: quantityFinal,
        unitPriceCents: Math.round(unitPriceCents),
        totalPriceCents: Math.round(totalPriceCents),
      });
    }

    if (!draft.merchant.trim()) {
      Alert.alert('Eksik bilgi', 'Market adını gir.');
      return;
    }
    if (nextItems.length === 0) {
      Alert.alert('Eksik bilgi', 'En az bir ürün ekle.');
      return;
    }

    const committedDraft = {
      ...draft,
      totalAmountCents: totalCents,
      items: nextItems,
    };
    setDraft(committedDraft);

    setSaving(true);
    try {
      const db = await getDatabase();
      const id = await saveReceiptFromDraft(db, committedDraft);
      setDraft(null);
      bumpDataVersion();
      await hapticSuccess();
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
        <Pressable onPress={() => router.back()} hitSlop={layout.hitSlop} style={styles.iconBtn} accessibilityLabel="Geri">
          <FontAwesome name="chevron-left" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Fişi Kontrol Et</Text>
        <View style={{ width: 18 }} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={keyboardOffset}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          contentInsetAdjustmentBehavior="automatic"
        >
          <TextField
            label="Market"
            value={draft.merchant}
            onChangeText={(merchant) => setDraft({ ...draft, merchant })}
            placeholder="Örn. Migros"
            keyboardType="default"
            returnKeyType="next"
            blurOnSubmit={false}
            autoCapitalize="words"
          />
          <TextField
            label="Tarih (YYYY-AA-GG)"
            value={draft.purchaseDate}
            onChangeText={(purchaseDate) => setDraft({ ...draft, purchaseDate })}
            placeholder="2026-08-23"
            keyboardType="numbers-and-punctuation"
            returnKeyType="next"
            blurOnSubmit={false}
            autoCapitalize="none"
          />
          <TextField
            label="Toplam"
            value={totalText}
            onChangeText={(value) => {
              setTotalText(value);
              const cents = parseMoneyInput(value);
              if (cents != null) {
                setDraft({ ...draft, totalAmountCents: cents });
              }
            }}
            onBlur={commitTotal}
            keyboardType="decimal-pad"
            placeholder="0,00"
          />

          <View style={styles.productsHeader}>
            <Text style={styles.section}>Ürünler</Text>
            <Pressable onPress={addItem}>
              <Text style={styles.link}>+ Ürün ekle</Text>
            </Pressable>
          </View>

          {draft.items.map((item) => {
            const texts = itemTexts[item.localId] ?? {
              quantity: formatQuantityInput(item.quantity),
              unitPrice: formatMoneyInput(item.unitPriceCents),
              totalPrice: formatMoneyInput(item.totalPriceCents),
            };

            return (
              <View key={item.localId} style={styles.itemCard}>
                <TextField
                  label="Ürün adı"
                  value={item.rawName}
                  onChangeText={(rawName) => updateRawName(item.localId, rawName)}
                  placeholder="Ürün adı"
                  keyboardType="default"
                  returnKeyType="next"
                  blurOnSubmit={false}
                  autoCapitalize="sentences"
                />
                <View style={styles.row2}>
                  <View style={{ flex: 1 }}>
                    <TextField
                      label="Adet"
                      value={texts.quantity}
                      onChangeText={(value) => {
                        patchItemTexts(item.localId, { quantity: value });
                        const quantity = parseQuantityInput(value);
                        if (quantity != null) {
                          applyQuantity(item.localId, quantity);
                        }
                      }}
                      onBlur={() => commitQuantity(item.localId)}
                      keyboardType="decimal-pad"
                      placeholder="1"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <TextField
                      label="Birim fiyat"
                      value={texts.unitPrice}
                      onChangeText={(value) => {
                        patchItemTexts(item.localId, { unitPrice: value });
                        const cents = parseMoneyInput(value);
                        if (cents != null) {
                          applyUnitPrice(item.localId, cents);
                        }
                      }}
                      onBlur={() => commitUnitPrice(item.localId)}
                      keyboardType="decimal-pad"
                      placeholder="0,00"
                    />
                  </View>
                </View>
                <TextField
                  label="Toplam"
                  value={texts.totalPrice}
                  onChangeText={(value) => {
                    patchItemTexts(item.localId, { totalPrice: value });
                    const cents = parseMoneyInput(value);
                    if (cents != null) {
                      applyTotalPrice(item.localId, cents);
                    }
                  }}
                  onBlur={() => commitItemTotal(item.localId)}
                  keyboardType="decimal-pad"
                  placeholder="0,00"
                />
                <Pressable onPress={() => removeItem(item.localId)}>
                  <Text style={styles.delete}>Ürünü sil</Text>
                </Pressable>
              </View>
            );
          })}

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

        <View style={[styles.footer, { paddingBottom: footerPad }]}>
          <Button title="Fişi Kaydet" onPress={() => void save()} loading={saving} />
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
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
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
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
  textAction: {
    minHeight: layout.minTouchSize,
    justifyContent: 'center',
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
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    backgroundColor: colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { colors, radius, spacing, typography } from '@/constants/theme';
import { layout, stackFooterInset } from '@/constants/layout';
import { getDatabase } from '@/db/client';
import { getReceiptById } from '@/db/repositories/receipts';
import {
  addSplitPerson,
  calculateSplitTotals,
  getSplitAssignments,
  listSplitPeople,
  persistSplitCalculation,
  removeSplitPerson,
} from '@/db/repositories/splits';
import type { ReceiptWithItems, SplitPerson, SplitResult } from '@/types';
import { formatMoney } from '@/utils/money';
import { hapticSuccess } from '@/utils/haptics';

type Assignment = 'shared' | string;

export default function SplitReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [receipt, setReceipt] = useState<ReceiptWithItems | null>(null);
  const [people, setPeople] = useState<SplitPerson[]>([]);
  const [assignments, setAssignments] = useState<Record<string, Assignment>>({});
  const [newName, setNewName] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const db = await getDatabase();
    const loaded = await getReceiptById(db, id);
    setReceipt(loaded);
    if (!loaded) return;

    const existingPeople = await listSplitPeople(db, id);
    setPeople(existingPeople);

    const restored = await getSplitAssignments(
      db,
      id,
      loaded.items.map((item) => item.id),
      existingPeople.map((person) => person.id),
    );
    setAssignments(restored);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const totals: SplitResult[] = useMemo(() => {
    if (!receipt || people.length === 0) return [];
    return calculateSplitTotals(
      receipt.items.map((item) => ({
        id: item.id,
        totalPriceCents: item.totalPriceCents,
      })),
      people.map((p) => ({ id: p.id, name: p.name })),
      assignments,
    );
  }, [assignments, people, receipt]);

  const addPerson = async () => {
    if (!id || !newName.trim()) return;
    const db = await getDatabase();
    const person = await addSplitPerson(db, id, newName.trim());
    setPeople((prev) => [...prev, person]);
    setNewName('');
  };

  const removePerson = async (personId: string) => {
    const db = await getDatabase();
    await removeSplitPerson(db, personId);
    setPeople((prev) => prev.filter((p) => p.id !== personId));
    setAssignments((prev) => {
      const next = { ...prev };
      for (const [itemId, value] of Object.entries(next)) {
        if (value === personId) next[itemId] = 'shared';
      }
      return next;
    });
  };

  const save = async () => {
    if (!id || !receipt) return;
    if (people.length === 0) {
      Alert.alert('Kişi ekle', 'Hesabı bölmek için en az bir kişi eklemelisin.');
      return;
    }
    setSaving(true);
    try {
      const db = await getDatabase();
      await persistSplitCalculation(
        db,
        id,
        receipt.items.map((item) => ({
          id: item.id,
          totalPriceCents: item.totalPriceCents,
        })),
        people.map((p) => ({ id: p.id, name: p.name })),
        assignments,
      );
      await hapticSuccess();
      Alert.alert('Kaydedildi', 'Bölüşüm hesaplandı.');
    } catch (error) {
      console.error(error);
      Alert.alert('Hata', 'Bölüşüm kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  if (!receipt) {
    return (
      <View style={[styles.screen, styles.centered, { paddingTop: insets.top }]}>
        <Text style={styles.meta}>Fiş bulunamadı.</Text>
        <Button title="Geri dön" onPress={() => router.back()} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + 56}
      >
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={layout.hitSlop} style={styles.iconBtn} accessibilityLabel="Geri">
          <FontAwesome name="chevron-left" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Fişi Böl</Text>
        <View style={{ width: 18 }} />
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: stackFooterInset(insets.bottom),
          gap: spacing.xl,
        }}
      >
        <View>
          <Text style={styles.section}>Kişiler</Text>
          <View style={styles.addRow}>
            <View style={{ flex: 1 }}>
              <TextField
                placeholder="İsim ekle"
                value={newName}
                onChangeText={setNewName}
                onSubmitEditing={() => void addPerson()}
                returnKeyType="done"
              />
            </View>
            <Button title="Ekle" onPress={() => void addPerson()} style={styles.addBtn} />
          </View>
          {people.map((person) => (
            <View key={person.id} style={styles.personRow}>
              <Text style={styles.personName}>{person.name}</Text>
              <Pressable
                onPress={() => void removePerson(person.id)}
                hitSlop={layout.hitSlop}
                style={styles.textAction}
              >
                <Text style={styles.remove}>Kaldır</Text>
              </Pressable>
            </View>
          ))}
        </View>

        <View>
          <Text style={styles.section}>Kim aldı?</Text>
          {receipt.items.map((item) => (
            <View key={item.id} style={styles.itemCard}>
              <Text style={styles.itemName} numberOfLines={2}>{item.displayName}</Text>
              <Text style={styles.meta}>{formatMoney(item.totalPriceCents)}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                <Chip
                  label="Ortak"
                  selected={assignments[item.id] === 'shared'}
                  onPress={() =>
                    setAssignments((prev) => ({ ...prev, [item.id]: 'shared' }))
                  }
                />
                {people.map((person) => (
                  <Chip
                    key={person.id}
                    label={person.name}
                    selected={assignments[item.id] === person.id}
                    onPress={() =>
                      setAssignments((prev) => ({ ...prev, [item.id]: person.id }))
                    }
                  />
                ))}
              </ScrollView>
            </View>
          ))}
        </View>

        <View>
          <Text style={styles.section}>Hesap</Text>
          {people.length === 0 ? (
            <Text style={styles.meta}>Toplamları görmek için kişi ekle.</Text>
          ) : (
            totals.map((row) => (
              <View key={row.personId} style={styles.totalRow}>
                <Text style={styles.personName}>{row.name}</Text>
                <Text style={styles.totalValue}>{formatMoney(row.amountCents)}</Text>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <Button title="Kaydet" onPress={() => void save()} loading={saving} />
      </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </Pressable>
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
  textAction: {
    minHeight: layout.minTouchSize,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  title: {
    ...typography.heading,
    color: colors.text,
  },
  section: {
    ...typography.section,
    color: colors.text,
    marginBottom: spacing.md,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  addBtn: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
  },
  personRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  personName: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  remove: {
    ...typography.captionMedium,
    color: colors.danger,
  },
  itemCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  itemName: {
    ...typography.bodyMedium,
    color: colors.text,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  chips: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  chip: {
    minHeight: layout.minTouchSize,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    marginRight: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    backgroundColor: colors.primarySoft,
  },
  chipText: {
    ...typography.captionMedium,
    color: colors.textSecondary,
  },
  chipTextSelected: {
    color: colors.primary,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  totalValue: {
    ...typography.price,
    color: colors.text,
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

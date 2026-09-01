import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { APP_NAME, APP_VERSION, CURRENCY_CODE } from '@/constants/config';
import { colors, spacing, typography } from '@/constants/theme';
import { getDatabase } from '@/db/client';
import { clearAllData, seedDemoData } from '@/db/seed';
import { useAppStore } from '@/store/appStore';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const bumpDataVersion = useAppStore((s) => s.bumpDataVersion);
  const [busy, setBusy] = useState(false);

  const loadDemo = async () => {
    setBusy(true);
    try {
      const db = await getDatabase();
      await clearAllData(db);
      await seedDemoData(db);
      bumpDataVersion();
      Alert.alert('Hazır', 'Örnek veriler yüklendi.');
    } catch (error) {
      console.error(error);
      Alert.alert('Hata', 'Örnek veriler yüklenemedi.');
    } finally {
      setBusy(false);
    }
  };

  const clearData = () => {
    Alert.alert(
      'Tüm verileri sil',
      'Tüm fişler ve ürün hafızası silinecek. Bu işlem geri alınamaz.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setBusy(true);
              try {
                const db = await getDatabase();
                await clearAllData(db);
                bumpDataVersion();
                Alert.alert('Silindi', 'Tüm veriler temizlendi.');
              } catch (error) {
                console.error(error);
                Alert.alert('Hata', 'Veriler silinemedi.');
              } finally {
                setBusy(false);
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <FontAwesome name="chevron-left" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>Ayarlar</Text>
        <View style={{ width: 18 }} />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: insets.bottom + spacing.huge,
          gap: spacing.xxl,
        }}
      >
        <View style={styles.block}>
          <Text style={styles.section}>Veri</Text>
          <Button
            title="Örnek verileri yükle"
            variant="secondary"
            loading={busy}
            onPress={() => void loadDemo()}
          />
          <Button
            title="Tüm verileri sil"
            variant="danger"
            disabled={busy}
            onPress={clearData}
          />
        </View>

        {__DEV__ ? (
          <View style={styles.block}>
            <Text style={styles.section}>Geliştirici</Text>
            <Text style={styles.meta}>OCR debug — Apple Vision + local parser</Text>
            <Button
              title="OCR Debug"
              variant="secondary"
              onPress={() => router.push('/dev/ocr-debug')}
            />
          </View>
        ) : null}

        <View style={styles.block}>
          <Text style={styles.section}>Para birimi</Text>
          <Text style={styles.body}>Türk Lirası ({CURRENCY_CODE})</Text>
          <Text style={styles.meta}>Tutarlar kuruş cinsinden saklanır.</Text>
        </View>

        <View style={styles.block}>
          <Text style={styles.section}>Hakkında</Text>
          <Text style={styles.body}>{APP_NAME}</Text>
          <Text style={styles.meta}>
            Aldığın ürünlerin fiyatlarını hatırlayan yerel bir yardımcı. Bulut hesabı yok;
            verilerin cihazında kalır.
          </Text>
          <Text style={styles.meta}>Sürüm {APP_VERSION}</Text>
        </View>
      </ScrollView>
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
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.heading,
    color: colors.text,
  },
  block: {
    gap: spacing.md,
  },
  section: {
    ...typography.section,
    color: colors.text,
  },
  body: {
    ...typography.body,
    color: colors.text,
  },
  meta: {
    ...typography.callout,
    color: colors.textSecondary,
  },
});

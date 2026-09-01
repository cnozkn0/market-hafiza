import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { layout } from '@/constants/layout';
import { colors, radius, spacing, typography } from '@/constants/theme';
import {
  isAppleOcrAvailable,
  recognizeReceiptText,
  type OcrResult,
} from '@/modules/market-receipt-ocr';
import { parseOcrToReceipt } from '@/services/localReceiptParser';
import { describeActiveParser } from '@/services/receiptParser';

/**
 * __DEV__ only — inspect Apple Vision OCR + local parser on a real receipt photo.
 */
export default function OcrDebugScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [ocr, setOcr] = useState<OcrResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!__DEV__) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <Text style={styles.meta}>Yalnızca development build.</Text>
      </View>
    );
  }

  const run = async (uri: string) => {
    setBusy(true);
    setError(null);
    setOcr(null);
    try {
      if (!isAppleOcrAvailable()) {
        throw new Error(
          "Apple Vision OCR bu build'de yok. npx expo run:ios --device ile Development Build kur.",
        );
      }
      const result = await recognizeReceiptText(uri);
      setOcr(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'OCR başarısız');
    } finally {
      setBusy(false);
    }
  };

  const pick = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('İzin gerekli', 'Galeri izni gerekli.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      await run(result.assets[0].uri);
    }
  };

  const camera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('İzin gerekli', 'Kamera izni gerekli.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 1 });
    if (!result.canceled && result.assets[0]?.uri) {
      await run(result.assets[0].uri);
    }
  };

  const parsed = ocr ? parseOcrToReceipt(ocr) : null;
  const avg =
    ocr && ocr.lines.length > 0
      ? ocr.lines.reduce((s, l) => s + l.confidence, 0) / ocr.lines.length
      : null;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + spacing.md }]}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={layout.hitSlop} style={styles.iconBtn}>
          <FontAwesome name="chevron-left" size={18} color={colors.text} />
        </Pressable>
        <Text style={styles.title}>OCR Debug</Text>
        <View style={{ width: layout.minTouchSize }} />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.xl,
          paddingBottom: insets.bottom + spacing.huge,
          gap: spacing.lg,
        }}
      >
        <Text style={styles.meta}>Parser: {describeActiveParser()}</Text>
        <Text style={styles.meta}>
          Native: {isAppleOcrAvailable() ? 'hazır' : 'yok (Expo Go / yanlış build)'}
        </Text>

        <View style={styles.row}>
          <Button title="Galeri" onPress={() => void pick()} style={{ flex: 1 }} disabled={busy} />
          <Button
            title="Kamera"
            variant="secondary"
            onPress={() => void camera()}
            style={{ flex: 1 }}
            disabled={busy}
          />
        </View>

        {busy ? <ActivityIndicator color={colors.primary} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {ocr ? (
          <View style={styles.card}>
            <Text style={styles.section}>OCR</Text>
            <Text style={styles.meta}>Süre: {ocr.durationMs ?? '—'} ms</Text>
            <Text style={styles.meta}>Satır: {ocr.lines.length}</Text>
            <Text style={styles.meta}>
              Ort. confidence:{' '}
              {avg != null ? `${(avg * 100).toFixed(1)}%` : '—'}
            </Text>
            <Text style={styles.mono}>{ocr.fullText}</Text>
          </View>
        ) : null}

        {parsed ? (
          <View style={styles.card}>
            <Text style={styles.section}>Parsed</Text>
            <Text style={styles.meta}>Merchant: {parsed.merchant ?? 'null'}</Text>
            <Text style={styles.meta}>Date: {parsed.date ?? 'null'}</Text>
            <Text style={styles.meta}>Total: {parsed.total ?? 'null'}</Text>
            <Text style={styles.meta}>
              Warnings: {(parsed.validationWarnings ?? []).join(', ') || '—'}
            </Text>
            {parsed.items.map((item, idx) => (
              <Text key={`${item.rawName}-${idx}`} style={styles.item}>
                {item.rawName} · {item.quantity} × {item.unitPrice ?? '—'} ={' '}
                {item.totalPrice}
              </Text>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  centered: { alignItems: 'center', justifyContent: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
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
  title: { ...typography.heading, color: colors.text, flex: 1, textAlign: 'center' },
  meta: { ...typography.caption, color: colors.textSecondary },
  section: { ...typography.section, color: colors.text, marginBottom: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  mono: {
    ...typography.caption,
    color: colors.text,
    fontFamily: 'Courier',
    marginTop: spacing.sm,
  },
  item: { ...typography.body, color: colors.text },
  error: { ...typography.body, color: colors.danger },
});

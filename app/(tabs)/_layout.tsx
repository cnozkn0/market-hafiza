import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';

import { AddReceiptSheet } from '@/components/receipts/AddReceiptSheet';
import { colors, radius, typography } from '@/constants/theme';
import { useAppStore } from '@/store/appStore';
import { createId } from '@/utils/id';
import { todayISO } from '@/utils/date';

function TabIcon(props: {
  name: React.ComponentProps<typeof FontAwesome>['name'];
  color: string;
}) {
  return <FontAwesome size={22} style={{ marginBottom: -2 }} name={props.name} color={props.color} />;
}

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const setDraft = useAppStore((s) => s.setDraft);
  const [sheetOpen, setSheetOpen] = useState(false);

  const openManual = () => {
    setSheetOpen(false);
    setDraft({
      merchant: '',
      purchaseDate: todayISO(),
      totalAmountCents: 0,
      imageUri: null,
      items: [
        {
          localId: createId('local'),
          rawName: '',
          quantity: 1,
          unitPriceCents: 0,
          totalPriceCents: 0,
        },
      ],
    });
    router.push('/receipt/review');
  };

  const startParse = async (imageUri: string) => {
    setSheetOpen(false);
    router.push({ pathname: '/parsing', params: { uri: imageUri } });
  };

  const openCamera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('İzin gerekli', 'Fiş fotoğrafı çekmek için kamera izni vermelisin.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
      allowsEditing: false,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      await startParse(result.assets[0].uri);
    }
  };

  const openGallery = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('İzin gerekli', 'Galeriden fiş seçmek için fotoğraf izni vermelisin.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      await startParse(result.assets[0].uri);
    }
  };

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.tabInactive,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            height: 56 + insets.bottom,
            paddingBottom: Math.max(insets.bottom, 8),
            paddingTop: 6,
          },
          tabBarLabelStyle: {
            ...typography.captionMedium,
            fontSize: 11,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Ana Sayfa',
            tabBarIcon: ({ color }) => <TabIcon name="home" color={String(color)} />,
          }}
        />
        <Tabs.Screen
          name="memory"
          options={{
            title: 'Hafızam',
            tabBarIcon: ({ color }) => <TabIcon name="archive" color={String(color)} />,
          }}
        />
        <Tabs.Screen
          name="add"
          options={{
            title: '',
            tabBarButton: () => (
              <View style={styles.addWrap}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Fiş Ekle"
                  onPress={() => setSheetOpen(true)}
                  hitSlop={8}
                  style={styles.addButton}
                >
                  <FontAwesome name="plus" size={18} color={colors.white} />
                  <Text style={styles.addLabel}>Fiş</Text>
                </Pressable>
              </View>
            ),
          }}
          listeners={{
            tabPress: (e) => {
              e.preventDefault();
              setSheetOpen(true);
            },
          }}
        />
        <Tabs.Screen
          name="receipts"
          options={{
            title: 'Fişler',
            tabBarIcon: ({ color }) => <TabIcon name="file-text-o" color={String(color)} />,
          }}
        />
        <Tabs.Screen
          name="inflation"
          options={{
            title: 'Enflasyonum',
            tabBarIcon: ({ color }) => <TabIcon name="line-chart" color={String(color)} />,
          }}
        />
      </Tabs>

      <AddReceiptSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onCamera={() => {
          void openCamera();
        }}
        onGallery={() => {
          void openGallery();
        }}
        onManual={openManual}
      />
    </>
  );
}

const styles = StyleSheet.create({
  addWrap: {
    top: -14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButton: {
    backgroundColor: colors.primary,
    width: 64,
    height: 64,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    shadowColor: colors.primary,
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  addLabel: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '600',
  },
});

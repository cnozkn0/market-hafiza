import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Light success feedback — use sparingly on meaningful completions only. */
export async function hapticSuccess(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Expo Go / simulator may lack haptics; ignore.
  }
}

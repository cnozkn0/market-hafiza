import { StyleSheet, Text, View } from 'react-native';

import { colors, spacing, typography } from '@/constants/theme';
import { formatSignedPercent } from '@/utils/percentage';

type Props = {
  percent: number | null;
  size?: 'sm' | 'md';
};

export function ChangeBadge({ percent, size = 'sm' }: Props) {
  if (percent == null) return null;

  const label = formatSignedPercent(percent);
  if (!label) return null;

  const up = percent > 0;
  const flat = percent === 0;
  const arrow = flat ? '→' : up ? '↑' : '↓';

  return (
    <View
      style={[
        styles.badge,
        flat ? styles.flat : up ? styles.up : styles.down,
        size === 'md' && styles.badgeMd,
      ]}
    >
      <Text
        style={[
          styles.text,
          flat ? styles.flatText : up ? styles.upText : styles.downText,
          size === 'md' && styles.textMd,
        ]}
      >
        {arrow} {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  badgeMd: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  up: {
    backgroundColor: colors.dangerSoft,
  },
  down: {
    backgroundColor: colors.successSoft,
  },
  flat: {
    backgroundColor: colors.surfaceMuted,
  },
  text: {
    ...typography.captionMedium,
  },
  textMd: {
    ...typography.bodyMedium,
  },
  upText: {
    color: colors.danger,
  },
  downText: {
    color: colors.success,
  },
  flatText: {
    color: colors.textSecondary,
  },
});

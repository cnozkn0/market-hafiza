import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/constants/theme';

type Props = {
  values: number[];
  height?: number;
};

/** Simple custom price sparkline without external chart libs. */
export function PriceSparkline({ values, height = 120 }: Props) {
  if (values.length === 0) {
    return <View style={[styles.wrap, { height }]} />;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(max - min, 1);
  const chronological = [...values].reverse();

  return (
    <View style={[styles.wrap, { height }]}>
      <View style={styles.chart}>
        {chronological.map((value, index) => {
          const ratio = (value - min) / range;
          const barHeight = Math.max(8, Math.round(ratio * (height - 24)));
          return (
            <View key={`${value}-${index}`} style={styles.barTrack}>
              <View style={[styles.bar, { height: barHeight }]} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    justifyContent: 'flex-end',
  },
  chart: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingTop: spacing.md,
  },
  barTrack: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  bar: {
    borderRadius: 6,
    backgroundColor: colors.primaryMuted,
    minHeight: 8,
  },
});

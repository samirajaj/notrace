import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Label, s, useTheme } from './ui';

const styles = StyleSheet.create({
  strip: {
    justifyContent: 'space-between',
    gap: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    borderColor: 'transparent',
    flexShrink: 1,
    borderRadius: 0,
    borderBottomWidth: 3,
    paddingTop: 3,
    paddingHorizontal: 3,
  },
  label: { fontSize: 14 },
});

export function TabStrip<T extends string>({
  items,
  current,
  change,
}: {
  items: readonly T[];
  current: T;
  change: (item: T) => void;
}) {
  const { colors, large } = useTheme();
  return (
    <View style={[s.row, styles.strip, { borderColor: colors.border }]}>
      {items.map(item => {
        const active = item === current;
        return (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => change(item)}
            style={[
              s.control,
              styles.tab,
              active && { borderColor: colors.primary },
            ]}
          >
            <Label
              style={[
                s.centered,
                !large && styles.label,
                active && s.bold,
                { color: active ? colors.primary : colors.textSecondary },
              ]}
            >
              {item}
            </Label>
          </Pressable>
        );
      })}
    </View>
  );
}

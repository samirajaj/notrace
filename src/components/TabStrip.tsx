import React from 'react';
import { Pressable, StyleSheet, View, ToastAndroid } from 'react-native';
import { Glyph, IconName, Label, s, useTheme } from './ui';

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
  icons,
  change,
}: {
  items: readonly T[];
  current: T;
  icons?: IconName[];
  change: (item: T) => void;
}) {
  const { colors, large } = useTheme();
  return (
    <View style={[s.row, styles.strip, { borderColor: colors.border }]}>
      {items.map((item, i) => {
        const glyph = icons?.[i];
        const active = item === current;
        return (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityLabel={item}
            onLongPress={
              glyph
                ? () => ToastAndroid.show(item, ToastAndroid.SHORT)
                : undefined
            }
            accessibilityState={{ selected: active }}
            onPress={() => change(item)}
            style={[
              s.control,
              styles.tab,
              active && { borderColor: colors.primary },
            ]}
          >
            {glyph ? (
              <Glyph
                name={glyph}
                color={active ? colors.primary : colors.textSecondary}
              />
            ) : (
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
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

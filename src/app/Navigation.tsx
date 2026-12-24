import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Glyph, Label, s, useTheme } from '../components/ui';

const main = {
  home: 'bell',
  chats: 'apps',
  find: 'search',
  saved: 'archive',
  settings: 'settings',
} as const;
export type Tab = keyof typeof main | 'apps' | 'stats';
const styles = StyleSheet.create({
  nav: {
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
  },
  indicator: {
    borderRadius: 20,
    minWidth: 54,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tab: { gap: 3, paddingVertical: 4, minHeight: 56 },
});

export function Navigation({
  current,
  change,
}: {
  current: Tab;
  change: (tab: Tab) => void;
}) {
  const { t, colors } = useTheme();
  return (
    <View
      style={[
        styles.nav,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {(Object.keys(main) as (keyof typeof main)[]).map(tab => {
        const selected = current === tab;
        const color = selected ? colors.selectedText : colors.textSecondary;
        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityLabel={t[tab]}
            accessibilityState={{ selected }}
            onPress={() => change(tab)}
            style={[s.fill, s.control, styles.tab]}
          >
            <View
              style={[
                styles.indicator,
                selected && { backgroundColor: colors.selected },
              ]}
            >
              <Glyph name={main[tab]} color={color} size={21} />
            </View>
            <Label
              style={[s.caption, s.centered, selected && s.bold, { color }]}
            >
              {t[tab]}
            </Label>
          </Pressable>
        );
      })}
    </View>
  );
}

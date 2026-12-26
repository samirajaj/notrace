import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Glyph, IconName, Label, s, useTheme } from '../../components/ui';
import { savingCopy } from './copy';

const styles = StyleSheet.create({
  block: { borderRadius: 12, padding: 16, gap: 16 },
  row: { alignItems: 'flex-start', gap: 12 },
  detail: { gap: 2 },
  name: { fontSize: 14 },
});

export function Summary({
  count,
  lastSaved,
}: {
  count: number;
  lastSaved?: number;
}) {
  const { rtl, colors, locale } = useTheme();
  const c = savingCopy(rtl);
  const time = lastSaved
    ? new Date(lastSaved).toLocaleString(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : c.none;
  const lines: [IconName, string, string][] = [
    ['lock', c.access, c.enabled],
    ['bell', c.delivery, c.connected],
    ['apps', c.selected, count.toLocaleString(locale)],
    ['archive', c.last, time],
  ];
  return (
    <View style={[styles.block, { backgroundColor: colors.surfaceMuted }]}>
      {lines.map(([icon, name, value]) => (
        <View key={name} style={[s.row, styles.row]} accessible>
          <Glyph name={icon} size={20} />
          <View style={[styles.detail, s.fill]}>
            <Label muted style={styles.name}>
              {name}
            </Label>
            <Label style={s.bold}>{value}</Label>
          </View>
        </View>
      ))}
    </View>
  );
}

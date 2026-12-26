import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Glyph, Label, s, useTheme } from '../../components/ui';
import { savingCopy } from './copy';

type Picture = 'more' | 'bell' | 'lock' | 'toggle' | 'settings' | 'reset';
const styles = StyleSheet.create({
  line: { gap: 12, alignItems: 'flex-start' },
  number: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  index: { fontSize: 14, fontWeight: '600' },
  tile: {
    width: 48,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  toggle: {
    width: 30,
    height: 18,
    padding: 3,
    borderRadius: 10,
    alignItems: 'flex-end',
  },
  knob: { width: 12, height: 12, borderRadius: 6 },
  step: { paddingVertical: 4 },
});
function Illustration({ picture }: { picture: Picture }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}
      accessible={false}
    >
      {picture === 'toggle' ? (
        <View style={[styles.toggle, { backgroundColor: colors.primary }]}>
          <View style={[styles.knob, { backgroundColor: colors.onPrimary }]} />
        </View>
      ) : (
        <Glyph name={picture} size={22} />
      )}
    </View>
  );
}

export function Guide({ mode }: { mode: 'access' | 'restricted' | 'fix' }) {
  const { rtl, colors, locale } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < 300;
  const copy = savingCopy(rtl);
  const steps: [string, Picture][] =
    mode === 'restricted'
      ? [
          [copy.menu, 'more'],
          [copy.unlock, 'lock'],
          [copy.return, 'bell'],
        ]
      : mode === 'fix'
      ? [
          [copy.verify, 'bell'],
          [copy.restart, 'reset'],
          [copy.battery, 'settings'],
        ]
      : [
          [copy.select, 'bell'],
          [copy.switchOn, 'toggle'],
        ];
  return (
    <View style={s.stack}>
      {steps.map(([text, picture], index) => (
        <View
          key={picture}
          style={[s.row, styles.line, styles.step]}
          accessible
        >
          {!narrow && (
            <View style={[styles.number, { backgroundColor: colors.selected }]}>
              <Label
                maxFontSizeMultiplier={1.3}
                style={[styles.index, { color: colors.selectedText }]}
              >
                {(index + 1).toLocaleString(locale)}
              </Label>
            </View>
          )}
          <View style={s.fill}>
            <Label>{text}</Label>
            {rtl && picture === 'more' && (
              <Label muted style={s.caption}>
                Allow restricted settings
              </Label>
            )}
          </View>
          <Illustration picture={picture} />
        </View>
      ))}
    </View>
  );
}

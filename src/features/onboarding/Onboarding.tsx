import React from 'react';
import {
  ScrollView,
  Image,
  useWindowDimensions,
  StyleSheet,
  View,
} from 'react-native';
import { Action, Label, Card, Glyph, s, useTheme } from '../../components/ui';
import type { Status } from '../../native/NativeArchive';
import { useSavingControls } from '../permissions/SavingProvider';
import { savingCopy } from '../permissions/copy';

const styles = StyleSheet.create({
  page: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  art: { width: 116, height: 116 },
  smallArt: { width: 70, height: 70 },

  line: { alignItems: 'flex-start' },
  name: { fontSize: 34, fontWeight: '700' },
});
export function Onboarding({
  status,
  finish,
  language,
}: {
  status: Status;
  finish: (selectApps: boolean) => void;
  language: () => void;
}) {
  const { dark, t, rtl, locale } = useTheme();
  const saving = useSavingControls();
  const c = savingCopy(rtl);
  const canChoose = status.granted && status.connected;
  const { height, fontScale } = useWindowDimensions();
  const compact = height / fontScale < 700;
  const notes = [
    ['bell', t.consent],
    ['lock', c.local],
    ['info', c.control],
  ] as const;
  return (
    <ScrollView contentContainerStyle={[s.inset, s.grow, styles.page]}>
      <View style={s.row}>
        <Label muted style={[s.fill, s.caption]}>
          {t.setupProgress} {Number(1).toLocaleString(locale)} /{' '}
          {Number(4).toLocaleString(locale)}
        </Label>
        <Action
          kind="plain"
          icon="globe"
          label={rtl ? 'English' : 'العربية'}
          onPress={language}
        />
      </View>
      <View style={[s.center, s.grow]}>
        <Image
          style={[styles.art, compact && styles.smallArt]}
          source={
            dark
              ? require('../../../assets/branding/onboarding-dark.png')
              : require('../../../assets/branding/onboarding-light.png')
          }
        />
        <Label accessibilityRole="header" style={styles.name}>
          Notrace
        </Label>
        <Label style={[s.heading, s.centered]}>{t.intro}</Label>
      </View>
      <Card>
        {notes.map(([icon, text]) => (
          <View key={icon} style={[s.row, styles.line]}>
            <Glyph name={icon} size={20} />
            <Label muted={icon !== 'bell'} style={s.fill}>
              {text}
            </Label>
          </View>
        ))}
      </Card>
      <View>
        <Action
          kind="solid"
          label={
            canChoose
              ? t.choose
              : saving?.state === 'stalled'
              ? c.help
              : c.setup
          }
          onPress={canChoose ? () => finish(true) : () => saving?.open()}
        />
        <Action kind="plain" label={c.later} onPress={() => finish(false)} />
      </View>
    </ScrollView>
  );
}

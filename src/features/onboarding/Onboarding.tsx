import React from 'react';
import { ScrollView, Image, StyleSheet, View } from 'react-native';
import { Action, Label, Card, Glyph, s, useTheme } from '../../components/ui';
import type { Status } from '../../native/NativeArchive';
import { Access } from '../permissions/Access';

const styles = StyleSheet.create({
  art: { width: 116, height: 116 },
  language: { alignSelf: 'flex-end' },
  line: { alignItems: 'flex-start' },
  name: { fontSize: 34, fontWeight: '700' },
});
export function Onboarding({
  status,
  finish,
  language,
}: {
  status: Status;
  finish: () => void;
  language: () => void;
}) {
  const { dark, t, rtl } = useTheme();
  const notes = [
    ['bell', t.consent],
    ['lock', t.privacy],
    ['info', t.limits],
  ] as const;
  return (
    <ScrollView contentContainerStyle={[s.inset, s.grow]}>
      <View style={styles.language}>
        <Action
          kind="plain"
          icon="globe"
          label={rtl ? 'English' : 'العربية'}
          onPress={language}
        />
      </View>
      <View style={[s.center, s.grow]}>
        <Image
          style={styles.art}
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
      <Access status={status} />
      <Action
        kind={status.granted ? 'solid' : 'plain'}
        label={status.granted ? t.choose : t.skip}
        onPress={finish}
      />
    </ScrollView>
  );
}

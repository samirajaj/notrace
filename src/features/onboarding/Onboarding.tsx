import React from 'react';
import { ScrollView, Image, StyleSheet, View } from 'react-native';
import { Action, Label, s, useTheme } from '../../components/ui';
import type { Status } from '../../native/NativeArchive';
import { Access } from '../permissions/Access';

const styles = StyleSheet.create({
  art: { width: 152, height: 152 },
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
  return (
    <ScrollView contentContainerStyle={[s.inset, s.grow]}>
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
      <Label>{t.consent}</Label>
      <Label muted>{t.privacy}</Label>
      <Label muted>{t.limits}</Label>
      <Access status={status} />
      <Action
        kind={status.granted ? 'solid' : 'plain'}
        label={status.granted ? t.choose : t.skip}
        onPress={finish}
      />
      <Action
        kind="plain"
        label={rtl ? 'English' : 'العربية'}
        onPress={language}
      />
    </ScrollView>
  );
}

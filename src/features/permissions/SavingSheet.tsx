import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Disclosure } from '../../components/Disclosure';
import { Sheet } from '../../components/Sheet';
import { Action, Glyph, Label, s, useTheme } from '../../components/ui';
import Native from '../../native/NativeArchive';
import { savingCopy } from './copy';
import { Guide } from './Guide';
import { Summary } from './Summary';
import type { SavingState } from './useSaving';

const styles = StyleSheet.create({
  scroll: { flexShrink: 1 },
  body: { gap: 16, paddingBottom: 8 },
  banner: { borderRadius: 12, padding: 14, gap: 12 },
});

type Props = {
  state: SavingState;
  backgroundRestricted?: boolean;
  count: number;
  lastSaved?: number;
  close: () => void;
  retry: () => void;
  choose: () => void;
};

export function SavingSheet({
  state,
  backgroundRestricted,
  count,
  lastSaved,
  close,
  retry,
  choose,
}: Props) {
  const { rtl, t, colors } = useTheme();
  const c = savingCopy(rtl);
  const [help, setHelp] = useState<'restricted' | 'fix'>();
  const mode =
    (state === 'off' && help === 'restricted') ||
    (state === 'stalled' && help === 'fix')
      ? help
      : undefined;
  const title =
    mode === 'restricted'
      ? c.restriction
      : mode === 'fix'
      ? c.help
      : state === 'off'
      ? c.needsAccess
      : state === 'choose'
      ? t.granted
      : c[state];
  async function launch(info = false) {
    const opened = await (info
      ? Native.openAppInfo()
      : Native.openSettings()
    ).catch(() => false);
    if (!opened) Alert.alert(info ? c.manualInfo : c.unavailable);
    else setHelp(undefined);
  }
  const settings = (
    <Action label={c.open} kind="solid" onPress={() => launch()} />
  );
  const blocked = (
    <Action
      label={c.blocked}
      kind="plain"
      onPress={() => setHelp('restricted')}
    />
  );
  const background = (
    <Disclosure
      icon="settings"
      title={c.background}
      initial={state !== 'ready'}
    >
      <Label>{c.battery}</Label>
      <DeviceHelp />
      <Action label={c.appInfo} onPress={() => launch(true)} />
    </Disclosure>
  );
  const body = () => {
    if (mode === 'restricted')
      return (
        <>
          <Label muted>{c.trust}</Label>
          <Guide mode="restricted" />
          <Label muted>{c.missing}</Label>
          <Action label={c.appInfo} kind="solid" onPress={() => launch(true)} />
          <Action
            label={c.back}
            kind="plain"
            onPress={() => setHelp(undefined)}
          />
        </>
      );
    if (mode === 'fix')
      return (
        <>
          <Guide mode="fix" />
          {background}
          {settings}
        </>
      );
    switch (state) {
      case 'off':
        return (
          <>
            <Label muted>{c.why}</Label>
            <Guide mode="access" />
            {settings}
            {blocked}
          </>
        );
      case 'checking':
        return (
          <View style={s.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Label style={s.centered}>{c.checkingHint}</Label>
          </View>
        );
      case 'stalled':
        return (
          <>
            <Label>{c.whyStalled}</Label>
            {backgroundRestricted && <Label style={s.bold}>{c.limited}</Label>}
            <Action kind="solid" label={c.retry} onPress={retry} />
            <Action
              kind="plain"
              label={c.help}
              onPress={() => setHelp('fix')}
            />
          </>
        );
      case 'failure':
        return <Label>{c.storage}</Label>;
      case 'choose':
        return (
          <>
            <View
              style={[
                s.row,
                styles.banner,
                { backgroundColor: colors.selected },
              ]}
            >
              <Glyph name="check" />
              <Label style={s.fill}>{c.chooseHint}</Label>
            </View>
            <Action label={t.choose} kind="solid" onPress={choose} />
            <Action label={c.manage} kind="plain" onPress={() => launch()} />
          </>
        );
      case 'limited':
      case 'ready':
        return (
          <>
            {state === 'limited' && <Label>{c.limitedHint}</Label>}
            <Summary count={count} lastSaved={lastSaved} />
            {background}
            <Action label={c.manage} onPress={() => launch()} />
          </>
        );
    }
  };
  return (
    <Sheet title={title} close={close}>
      <ScrollView
        key={mode || state}
        style={styles.scroll}
        contentContainerStyle={styles.body}
      >
        {body()}
      </ScrollView>
    </Sheet>
  );
}

function DeviceHelp() {
  const { rtl } = useTheme();
  const c = savingCopy(rtl);
  if (Platform.OS !== 'android') return null;
  const { Brand, Manufacturer } = Platform.constants;
  const device = [Brand, Manufacturer].map(value => value?.toLowerCase());
  if (device.some(name => ['xiaomi', 'redmi', 'poco'].includes(name)))
    return <Label>{c.xiaomi}</Label>;
  if (device.includes('samsung')) return <Label>{c.samsung}</Label>;
  return null;
}

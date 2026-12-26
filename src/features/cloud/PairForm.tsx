import React, { useState } from 'react';
import { Alert, Switch, TextInput, View } from 'react-native';
import { Action, Label, s, useTheme } from '../../components/ui';
import Cloud from '../../native/NativeCloud';
import { copy } from './copy';

export function PairForm({
  close,
  finish,
}: {
  close: () => void;
  finish: () => void;
}) {
  const { colors, rtl, t } = useTheme();
  const c = copy(rtl);
  const [origin, setOrigin] = useState('');
  const [code, setCode] = useState('');
  const [history, setHistory] = useState(false);
  const [inbox, setInbox] = useState(false);
  const [busy, setBusy] = useState(false);
  const style = [
    s.control,
    s.button,
    s.body,
    s.english,
    s.ltr,
    { color: colors.text, backgroundColor: colors.surfaceMuted },
  ];

  async function connect() {
    setBusy(true);
    try {
      await Cloud.pair(
        origin.trim(),
        code.trim().toLowerCase(),
        history,
        inbox,
      );
      finish();
    } catch {
      setCode('');
      Alert.alert(c.title, c.failed);
    } finally {
      setBusy(false);
    }
  }
  function confirm() {
    Alert.alert(
      c.connect,
      [
        origin.trim(),
        c.consent,
        history ? c.historyOn : '',
        inbox ? c.full : '',
      ]
        .join('\n\n')
        .trim(),
      [
        { text: t.cancel, style: 'cancel' },
        { text: c.connect, onPress: connect },
      ],
    );
  }
  return (
    <>
      <Label muted>{c.hint}</Label>
      <Label>{c.address}</Label>
      <TextInput
        accessibilityLabel={c.address}
        placeholder="https://..."
        placeholderTextColor={colors.textSecondary}
        value={origin}
        onChangeText={setOrigin}
        editable={!busy}
        keyboardType="url"
        autoCorrect={false}
        autoCapitalize="none"
        style={style}
        maxLength={300}
      />
      <Label>{c.code}</Label>
      <TextInput
        accessibilityLabel={c.code}
        value={code}
        onChangeText={setCode}
        secureTextEntry
        editable={!busy}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect={false}
        maxLength={24}
        style={style}
      />
      <View style={s.row}>
        <Label style={s.fill}>{c.history}</Label>
        <Switch
          accessibilityLabel={c.history}
          value={history}
          onValueChange={setHistory}
          disabled={busy}
        />
      </View>
      <View style={s.row}>
        <Label style={s.fill}>{c.inbox}</Label>
        <Switch
          accessibilityLabel={c.inbox}
          value={inbox}
          onValueChange={setInbox}
          disabled={busy}
        />
      </View>
      {inbox && (
        <Label muted style={s.caption}>
          {c.full}
        </Label>
      )}
      <Action
        label={busy ? t.loading : c.connect}
        kind="solid"
        disabled={busy || !origin.trim() || !/^[a-f\d]{16}$/i.test(code.trim())}
        onPress={confirm}
      />
      <Action
        label={t.cancel}
        kind="icon"
        icon="close"
        disabled={busy}
        onPress={close}
      />
    </>
  );
}

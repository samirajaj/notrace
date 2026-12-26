import React from 'react';
import { Alert, View } from 'react-native';
import Native, { Status } from '../../native/NativeArchive';
import { Action, Card, Label, s, useTheme, Glyph } from '../../components/ui';

export function Access({ status }: { status: Status }) {
  const { t } = useTheme();
  return (
    <Card>
      <View style={s.row}>
        <Glyph name="bell" />
        <Label style={[s.bold, s.fill]}>
          {!status.granted
            ? t.denied
            : status.connected
            ? t.granted
            : t.waiting}
        </Label>
      </View>
      {status.failed && <Label accessibilityRole="alert">{t.warning}</Label>}
      <Action
        kind={status.granted ? 'icon' : 'solid'}
        icon="settings"
        label={t.allow}
        onPress={() =>
          Native.openSettings().catch(() => Alert.alert(t.unavailable))
        }
      />
    </Card>
  );
}

import React, { useState } from 'react';
import { Alert, View, Switch } from 'react-native';
import { Action, Label, s, Card, useTheme, useTask } from '../../components/ui';
import Native, { Config } from '../../native/NativeArchive';

export function Privacy({
  config,
  save,
  refresh,
}: {
  config: Config;
  refresh: () => void;
  save: (key: string, value: string) => void;
}) {
  const { t } = useTheme();
  const task = useTask();
  const [showApps, toggle] = useState(false);
  const confirm = (label: string, body: string, action: () => void) =>
    Alert.alert(label, body, [
      { text: t.cancel },
      { text: t.apply, onPress: action },
    ]);
  return (
    <Card>
      <Label style={s.heading}>{t.privacyTitle}</Label>
      <View style={s.row}>
        <Label style={s.fill}>{t.autoRead}</Label>
        <Switch
          accessibilityLabel={t.autoRead}
          value={config.autoRead === true}
          onValueChange={value => save('autoRead', value ? 'yes' : 'no')}
        />
      </View>
      <Label muted style={s.caption}>
        {t.readHint}
      </Label>
      <Action
        label={config.appLock ? t.disableLock : t.enableLock}
        selected={config.appLock}
        onPress={() =>
          task(async () => {
            const ok = await Native.appLock(!config.appLock);
            if (!ok) Alert.alert(t.privacyTitle, t.lockFailed);
            refresh();
          })
        }
      />
      <Label muted style={s.caption}>
        {t.lockHint}
      </Label>
      <Action
        label={t.privateMode}
        selected={config.privateMode}
        onPress={() => save('private', config.privateMode ? 'no' : 'yes')}
      />
      <Label muted style={s.caption}>
        {t.categoryHint}
      </Label>

      <Action
        label={t.expireCodes}
        selected={config.expireCodes}
        onPress={() => {
          if (config.expireCodes) save('expireCodes', 'no');
          else
            confirm(t.expireCodes, t.expireHint, () =>
              save('expireCodes', 'yes'),
            );
        }}
      />
      <Action
        label={t.resumeAll}
        onPress={() =>
          confirm(t.resumeAll, t.resumeHint, () =>
            task(async () => {
              await Native.resetExclusions();
            }),
          )
        }
      />
      {config.sources.length > 0 && (
        <Action
          label={t.bySource}
          selected={showApps}
          onPress={() => toggle(!showApps)}
        />
      )}
      {showApps &&
        config.sources.map(app => (
          <View key={app.packageName} style={s.stack}>
            <Label style={s.bold}>{app.label}</Label>
            <View style={[s.row, s.wrap]}>
              {['inherit', '0', '7', '30', '90'].map(days => (
                <Action
                  key={days}
                  selected={app.retention === days}
                  label={
                    days === 'inherit'
                      ? t.defaultLimit
                      : days === '0'
                      ? t.forever
                      : days + ' ' + t.days
                  }
                  onPress={() =>
                    confirm(app.label, t.confirmRetention, () =>
                      save('keep:' + app.packageName, days),
                    )
                  }
                />
              ))}
            </View>
          </View>
        ))}
    </Card>
  );
}

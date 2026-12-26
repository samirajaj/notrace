import React from 'react';
import { Alert } from 'react-native';
import { Action, useTheme, useTask } from '../../components/ui';
import { Disclosure } from '../../components/Disclosure';
import Native, { Config } from '../../native/NativeArchive';
import { Toggle } from './Preference';

export function Privacy({
  config,
  save,
  refresh,
}: {
  config: Config;
  save: (key: string, value: string) => void;
  refresh: () => void;
}) {
  const { t } = useTheme();
  const task = useTask();
  const confirm = (label: string, body: string, fn: () => void) =>
    Alert.alert(label, body, [
      { text: t.cancel, style: 'cancel' },
      { text: t.apply, onPress: fn },
    ]);
  return (
    <Disclosure title={t.privacyTitle} icon="lock">
      <Toggle
        label={t.privateMode}
        checked={config.privateMode}
        hint={t.categoryHint}
        change={on => save('private', on ? 'yes' : 'no')}
      />
      <Toggle
        label={t.autoRead}
        checked={config.autoRead}
        hint={t.readHint}
        change={on => save('autoRead', on ? 'yes' : 'no')}
      />
      <Toggle
        label={t.appLock}
        checked={config.appLock}
        hint={t.lockHint}
        change={on =>
          task(async () => {
            if (!(await Native.appLock(on)))
              Alert.alert(t.privacyTitle, t.lockFailed);
            refresh();
          })
        }
      />
      <Toggle
        label={t.expireCodes}
        checked={config.expireCodes}
        change={on => {
          if (on)
            confirm(t.expireCodes, t.expireHint, () =>
              save('expireCodes', 'yes'),
            );
          else save('expireCodes', 'no');
        }}
      />
      <Action
        icon="reset"
        label={t.resumeAll}
        onPress={() =>
          confirm(t.resumeAll, t.resumeHint, () =>
            task(async () => {
              await Native.resetExclusions();
              refresh();
            }),
          )
        }
      />
    </Disclosure>
  );
}

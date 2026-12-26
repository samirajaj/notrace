import React, { useCallback } from 'react';
import { Alert } from 'react-native';
import { Disclosure } from '../../components/Disclosure';
import {
  Action,
  Label,
  s,
  useResource,
  useTask,
  useTheme,
} from '../../components/ui';
import Native, { Config } from '../../native/NativeArchive';
import { formatSize } from '../statistics/Statistics';
import { Choice } from './Preference';

export function Storage({
  config,
  revision,
  refresh,
  save,
}: {
  config: Config;
  revision: number;
  refresh: () => void;
  save: (key: string, value: string) => void;
}) {
  const { t, locale } = useTheme();
  const storage = useResource(
    useCallback(() => Native.stats(), []),
    revision,
  );
  const task = useTask();
  const limits = Object.fromEntries(
    [0, 7, 30, 90].map(days => [
      String(days),
      days ? days.toLocaleString(locale) + ' ' + t.days : t.forever,
    ]),
  );
  function keep(key: string, value: string) {
    const update = () => save(key, value);
    if (value === '0') update();
    else
      Alert.alert(t.retention, t.confirmRetention, [
        { text: t.cancel, style: 'cancel' },
        { text: t.apply, onPress: update },
      ]);
  }
  return (
    <Disclosure
      icon="storage"
      title={t.storage}
      summary={
        storage.value
          ? formatSize(storage.value.bytes, locale)
          : storage.error
          ? t.error
          : t.loading
      }
    >
      <Choice
        icon="calendar"
        title={t.retention}
        value={String(config.retention)}
        options={limits}
        change={value => keep('retention', value)}
      />
      <Label muted style={s.caption}>
        {t.retentionHint}
      </Label>
      {config.sources.length > 0 && (
        <Disclosure icon="apps" title={t.bySource}>
          {config.sources.map(app => (
            <Choice
              key={app.packageName}
              icon="calendar"
              title={app.label}
              value={app.retention ?? 'inherit'}
              options={{ inherit: t.defaultLimit, ...limits }}
              change={v => keep('keep:' + app.packageName, v)}
            />
          ))}
        </Disclosure>
      )}
      <Action
        icon="trash"
        label={t.clear}
        onPress={() =>
          Alert.alert(t.clear, t.confirmClear, [
            { text: t.cancel, style: 'cancel' },
            {
              text: t.remove,
              onPress: () =>
                task(async () => {
                  await Native.clear();
                  storage.refresh();
                  refresh();
                }),
            },
          ])
        }
      />
    </Disclosure>
  );
}

import React, { useCallback } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import Native, { Config, Status } from '../../native/NativeArchive';
import {
  Action,
  Card,
  Label,
  s,
  useTheme,
  useResource,
  useTask,
} from '../../components/ui';
import { CloudSettings } from '../cloud/CloudSettings';
import { Access } from '../permissions/Access';
import { formatSize } from '../statistics/Statistics';

export function Settings({
  activity,
  config,
  status,
  choose,
  refresh,
}: {
  activity: () => void;
  config: Config;
  status: Status;
  choose: () => void;
  refresh: () => void;
}) {
  const { t } = useTheme();
  const storage = useResource(useCallback(() => Native.stats(), []));
  const task = useTask();
  function save(key: string, value: string) {
    task(async () => {
      await Native.preference(key, value);
      refresh();
      storage.refresh();
    });
  }
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.inset}
    >
      <Card>
        <Action label={t.monitoring} icon="apps" onPress={choose} />
        <Action label={t.stats} icon="stats" onPress={activity} />
      </Card>
      <CloudSettings />
      <Card>
        <Label style={s.heading}>{t.theme}</Label>
        <View style={[s.row, s.wrap]}>
          {(['system', 'light', 'dark'] as const).map(key => (
            <Action
              key={key}
              label={t[key]}
              selected={config.theme === key}
              onPress={() => save('theme', key)}
            />
          ))}
        </View>
        <Label style={s.heading}>{t.reading}</Label>
        <Action
          label={t.classify}
          selected={config.categories}
          onPress={() => save('categories', config.categories ? 'no' : 'yes')}
        />
        <Action
          label={t.privateMode}
          selected={config.privateMode}
          onPress={() => save('private', config.privateMode ? 'no' : 'yes')}
        />
        <Label muted style={s.caption}>
          {t.categoryHint}
        </Label>
        <View style={[s.row, s.wrap]}>
          <Action
            label={t.compact}
            selected={config.density === 'compact'}
            onPress={() =>
              save(
                'density',
                config.density === 'compact' ? 'comfortable' : 'compact',
              )
            }
          />
          <Action
            label={t.largeText}
            selected={config.textSize === 'large'}
            onPress={() =>
              save('textSize', config.textSize === 'large' ? 'normal' : 'large')
            }
          />
        </View>
        <Label style={s.heading}>{t.language}</Label>
        <View style={[s.row, s.wrap]}>
          <Action
            label="English"
            selected={config.language === 'en'}
            onPress={() => save('language', 'en')}
          />
          <Action
            label="العربية"
            selected={config.language === 'ar'}
            onPress={() => save('language', 'ar')}
          />
        </View>
      </Card>
      <Label style={s.heading}>{t.access}</Label>
      <Access status={status} />
      <Card>
        <Label style={s.heading}>{t.retention}</Label>
        <View style={[s.row, s.wrap]}>
          {[0, 7, 30, 90].map(days => (
            <Action
              key={days}
              selected={days === config.retention}
              label={days ? days + ' ' + t.days : t.forever}
              onPress={() => {
                if (!days) {
                  save('retention', '0');
                  return;
                }
                Alert.alert(t.retention, t.confirmRetention, [
                  { text: t.cancel },
                  {
                    text: t.apply,
                    onPress: () => save('retention', String(days)),
                  },
                ]);
              }}
            />
          ))}
        </View>
        <Label muted>{t.retentionHint}</Label>
        <Label style={s.bold}>
          {t.storage} ·{' '}
          {storage.value
            ? formatSize(storage.value.bytes)
            : storage.error
            ? t.error
            : t.loading}
        </Label>
        <Action
          label={t.clear}
          icon="trash"
          onPress={() =>
            Alert.alert(t.clear, t.confirmClear, [
              { text: t.cancel },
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
      </Card>
      <Card>
        <Label style={s.heading}>{t.about}</Label>
        <Label>{t.privacy}</Label>
        <Label muted>{t.limits}</Label>
        <Label>
          {t.version} {config.version}
        </Label>
        <Label selectable>github.com/samirajaj/notrace</Label>
      </Card>
    </ScrollView>
  );
}

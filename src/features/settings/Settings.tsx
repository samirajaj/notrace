import React from 'react';
import { ScrollView, View, StyleSheet, Pressable } from 'react-native';
import Native, { Config, Status } from '../../native/NativeArchive';
import { Card, Glyph, Label, s, useTheme, useTask } from '../../components/ui';
import { Disclosure } from '../../components/Disclosure';
import { Privacy } from './Privacy';
import { Storage } from './Storage';
import { Choice, Toggle } from './Preference';
import { CloudSettings } from '../cloud/CloudSettings';
import { copy } from '../cloud/copy';
import { Access } from '../permissions/Access';

const styles = StyleSheet.create({
  link: { minHeight: 48, gap: 12 },
  links: { paddingVertical: 4 },
  next: { transform: [{ rotate: '180deg' }] },
});
export function Settings({
  config,
  status,
  choose,
  refresh,
}: {
  config: Config;
  status: Status;
  choose: () => void;
  refresh: () => void;
}) {
  const { t, locale, rtl, colors } = useTheme();
  const task = useTask();
  const [revision, updated] = React.useReducer(n => n + 1, 0);
  function save(key: string, value: string) {
    task(async () => {
      await Native.preference(key, value);
      if (
        key === 'retention' ||
        key === 'expireCodes' ||
        key.startsWith('keep:')
      )
        updated();
      refresh();
    });
  }
  const monitored = config.sources.filter(app => app.enabled).length;
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.inset}
    >
      <Card style={styles.links}>
        <Pressable
          accessibilityRole="button"
          style={[s.row, styles.link]}
          onPress={choose}
        >
          <Glyph name="apps" />
          <Label style={[s.fill, s.bold]}>{t.monitoring}</Label>
          <Label muted>{monitored.toLocaleString(locale)}</Label>
          <View style={styles.next}>
            <Glyph name="back" size={18} color={colors.textSecondary} />
          </View>
        </Pressable>
      </Card>
      <Disclosure title={t.theme} icon="moon" initial>
        <Choice
          title={t.language}
          value={config.language}
          options={{ en: 'English', ar: 'العربية' }}
          icon="globe"
          change={v => save('language', v)}
        />
        <Choice
          title={t.colorScheme}
          value={config.theme}
          options={{ system: t.system, light: t.light, dark: t.dark }}
          icon="moon"
          change={v => save('theme', v)}
        />
        <Toggle
          label={t.grouped}
          checked={config.byApp}
          change={on => save('inboxOrder', on ? 'app' : 'recent')}
        />
        <Toggle
          label={t.compact}
          checked={config.density === 'compact'}
          change={on => save('density', on ? 'compact' : 'comfortable')}
        />
        <Toggle
          label={t.largeText}
          checked={config.textSize === 'large'}
          change={on => save('textSize', on ? 'large' : 'normal')}
        />
        <Toggle
          label={t.classify}
          checked={config.categories}
          change={on => save('categories', on ? 'yes' : 'no')}
        />
      </Disclosure>
      <Privacy config={config} refresh={refresh} save={save} />
      <Storage
        revision={revision}
        config={config}
        refresh={refresh}
        save={save}
      />
      <Disclosure icon="cloud" title={copy(rtl).title}>
        <CloudSettings />
      </Disclosure>
      <Disclosure
        icon="bell"
        title={t.access}
        initial={!status.granted || status.failed}
      >
        <Access status={status} />
      </Disclosure>
      <Disclosure
        title={t.about}
        icon="info"
        summary={t.version + ' ' + config.version}
      >
        <Label>{t.privacy}</Label>
        <Label muted>{t.limits}</Label>
        <Label>
          {t.version} {config.version}
        </Label>
        <Label selectable>github.com/samirajaj/notrace</Label>
      </Disclosure>
    </ScrollView>
  );
}

import React, { useCallback, useState } from 'react';
import { FlatList, Switch, View } from 'react-native';
import Native, { Source } from '../../native/NativeArchive';
import {
  Action,
  AppIcon,
  Busy,
  Card,
  Failure,
  Label,
  s,
  Search,
  useResource,
  useTask,
  useTheme,
} from '../../components/ui';

export function Apps({
  sources,
  refresh,
}: {
  sources: Source[];
  refresh: () => void;
}) {
  const { colors, t } = useTheme();
  const [query, set] = useState('');
  const [only, showOnly] = useState(false);
  const [busy, mark] = useState(false);
  const task = useTask();
  const load = useCallback(() => Native.installed(), []);
  const { value, error, refresh: retry } = useResource(load);
  if (error) return <Failure retry={retry} />;
  if (!value) return <Busy />;
  const monitored = new Set(
    sources.filter(x => x.enabled).map(x => x.packageName),
  );
  const items = value.filter(
    app =>
      (!only || monitored.has(app.packageName)) &&
      (app.label + ' ' + app.packageName)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <View style={[s.fill, s.inset]}>
      <Label muted>{t.hint}</Label>
      <Search value={query} set={set} placeholder={t.searchApps} />
      <View style={[s.row, s.wrap]}>
        <Action
          label={t.all}
          selected={!only}
          onPress={() => showOnly(false)}
        />
        <Action
          label={t.monitoring + ' · ' + monitored.size}
          selected={only}
          onPress={() => showOnly(true)}
        />
      </View>
      <FlatList
        data={items}
        keyExtractor={app => app.packageName}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.stack}
        ListEmptyComponent={<Label muted>{t.noResults}</Label>}
        renderItem={({ item }) => (
          <Card style={s.row}>
            <AppIcon pkg={item.packageName} />
            <View style={s.fill}>
              <Label style={s.bold}>{item.label}</Label>
              <Label muted style={s.caption}>
                {item.packageName}
              </Label>
            </View>
            <Switch
              style={s.control}
              accessibilityLabel={item.label}
              disabled={busy}
              trackColor={{ true: colors.primary, false: colors.textSecondary }}
              thumbColor={colors.surface}
              value={monitored.has(item.packageName)}
              onValueChange={enabled =>
                task(async () => {
                  mark(true);
                  try {
                    await Native.monitor(item.packageName, enabled);
                    refresh();
                  } finally {
                    mark(false);
                  }
                })
              }
            />
          </Card>
        )}
      />
    </View>
  );
}

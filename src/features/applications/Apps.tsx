import React, { useCallback, useState } from 'react';
import { FlatList, Switch, View, StyleSheet } from 'react-native';
import Native, { Source } from '../../native/NativeArchive';
import {
  AppIcon,
  Busy,
  Failure,
  Label,
  s,
  Search,
  useResource,
  useTask,
  useTheme,
} from '../../components/ui';

import { TabStrip } from '../../components/TabStrip';
const styles = StyleSheet.create({
  row: {
    minHeight: 68,
    paddingVertical: 8,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  hint: { paddingBottom: 8 },
  page: { paddingHorizontal: 16, paddingTop: 6 },
});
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
    <View style={[s.fill, styles.page, { backgroundColor: colors.surface }]}>
      <Search value={query} set={set} placeholder={t.searchApps} />
      <TabStrip
        items={[t.all, t.monitoring + ' · ' + monitored.size]}
        current={only ? t.monitoring + ' · ' + monitored.size : t.all}
        change={label => showOnly(label !== t.all)}
      />
      <FlatList
        data={items}
        keyExtractor={app => app.packageName}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <Label muted style={[s.caption, styles.hint]}>
            {t.hint}
          </Label>
        }
        ListEmptyComponent={<Label muted>{t.noResults}</Label>}
        renderItem={({ item }) => (
          <View style={[s.row, styles.row, { borderColor: colors.border }]}>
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
          </View>
        )}
      />
    </View>
  );
}

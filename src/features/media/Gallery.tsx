import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import Media, {
  MediaFilter,
  MediaItem,
  ImportResult,
} from '../../native/NativeMedia';
import type { Source } from '../../native/NativeArchive';
import {
  Action,
  Busy,
  Card,
  Failure,
  Glyph,
  Label,
  Search,
  s,
  useResource,
  useTask,
  useTheme,
} from '../../components/ui';
import { Choice, Toggle } from '../settings/Preference';
import { formatSize } from '../statistics/Statistics';
import { Artwork, MediaDetail } from './MediaDetail';
import { MediaSettings } from './MediaSettings';
import type { Scope } from './MediaRoute';
import { kindName, mediaCopy, originName } from './copy';

const styles = StyleSheet.create({
  header: { paddingHorizontal: 6, minHeight: 60 },
  tools: { gap: 4 },
  item: { paddingVertical: 12 },
  list: { gap: 8 },
  rule: { borderBottomWidth: StyleSheet.hairlineWidth },
});
const defaults: MediaFilter = {
  query: '',
  pkg: '',
  kind: '',
  thread: '',
  parent: 0,
  favorite: false,
  unlinked: false,
  days: 0,
  before: 0,
};

export function Gallery({
  scope,
  sources,
  granted,
  revision,
  close,
  incoming,
  acknowledge,
}: {
  scope: Scope;
  sources: Source[];
  granted: boolean;
  revision: number;
  close: () => void;
  incoming: number;
  acknowledge: () => void;
}) {
  const { t, rtl, locale, colors, privateMode } = useTheme();
  const copy = mediaCopy(rtl);
  const task = useTask();
  const [item, open] = useState<MediaItem>();
  const [settings, configure] = useState(false);
  const [filters, expand] = useState(false);
  const [filter, set] = useState<MediaFilter>({ ...defaults, ...scope });
  const [busy, working] = useState(false);
  const [page, go] = useState<number[]>([]);
  const state = useResource(
    useCallback(() => Media.state(), []),
    revision,
  );
  const rows = useResource(
    useCallback(() => Media.page(filter), [filter]),
    revision,
  );
  const update = (patch: Partial<MediaFilter>) => {
    set({ ...filter, ...patch, before: 0 });
    go([]);
  };
  const back = useCallback(() => {
    if (incoming) {
      acknowledge();
      task(() => Media.receive(incoming, false));
      return;
    }
    if (item) open(undefined);
    else if (settings) configure(false);
    else if (filters) expand(false);
    else close();
  }, [acknowledge, close, incoming, item, settings, filters, task]);
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => listener.remove();
  }, [back]);
  const refresh = () => {
    state.refresh();
    rows.refresh();
  };
  const finish = () => {
    open(undefined);
    refresh();
  };
  function run(action: () => Promise<unknown>) {
    if (busy) return;
    working(true);
    task(async () => {
      try {
        await action();
      } finally {
        working(false);
        refresh();
      }
    });
  }
  function report({ saved, skipped, failed }: ImportResult, always = false) {
    if (always || saved + skipped + failed)
      Alert.alert(
        copy.title,
        [
          copy.saved + ' · ' + saved,
          copy.skipped + ' · ' + skipped,
          copy.errors + ' · ' + failed,
          failed ? copy.failed : '',
        ]
          .filter(Boolean)
          .join('\n'),
      );
  }
  const save = (id: number) =>
    Alert.alert(id ? copy.export : copy.backup, copy.warning, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.apply,
        onPress: () =>
          run(async () => {
            if (await Media.exportFiles(id)) Alert.alert(copy.done);
          }),
      },
    ]);
  const scoped = !!(scope.parent || scope.thread);
  const title = incoming
    ? copy.title
    : item
    ? copy.details
    : settings
    ? copy.settings
    : (!privateMode && scope.name) || copy.title;
  const label = (pkg: string) =>
    sources.find(a => a.packageName === pkg)?.label || copy.manual;
  const config = state.value;
  const controls = (
    <View style={s.stack}>
      <View style={[s.row, styles.tools]}>
        <View style={s.fill}>
          <Search
            value={filter.query}
            set={query => update({ query })}
            placeholder={copy.search}
          />
        </View>
        <Action
          kind="icon"
          icon="filter"
          label={t.filter}
          selected={filters}
          onPress={() => expand(!filters)}
        />
        <Action
          kind="icon"
          icon="star"
          label={t.favorites}
          selected={filter.favorite}
          onPress={() => update({ favorite: !filter.favorite })}
        />
      </View>
      {filters && (
        <Card>
          {!scoped && (
            <Choice
              icon="apps"
              title={t.appFilter}
              value={filter.pkg}
              options={{
                '': t.allApps,
                '*': copy.manual,
                ...Object.fromEntries(
                  sources.map(a => [a.packageName, a.label]),
                ),
              }}
              change={pkg => update({ pkg })}
            />
          )}
          <Choice
            icon="folder"
            title={t.mediaType}
            value={filter.kind}
            options={{ '': t.all, ...copy.kinds }}
            change={kind => update({ kind })}
          />
          <Choice
            icon="calendar"
            title={copy.recent}
            value={String(filter.days)}
            options={{
              '0': t.anytime,
              ...Object.fromEntries(
                [1, 7, 30, 90].map(n => [
                  n,
                  n.toLocaleString(locale) + ' ' + t.days,
                ]),
              ),
            }}
            change={days => update({ days: Number(days) })}
          />
          {!scoped && (
            <Toggle
              label={copy.unlinked}
              checked={filter.unlinked}
              change={unlinked => update({ unlinked })}
            />
          )}
          <Action
            label={t.reset}
            icon="reset"
            onPress={() => update({ ...defaults, ...scope })}
          />
        </Card>
      )}
      {!scoped && (
        <View style={[s.row, s.wrap]}>
          <Action
            label={copy.import}
            disabled={busy}
            icon="plus"
            onPress={() =>
              run(async () => {
                report(await Media.pick());
                update(defaults);
              })
            }
          />
          {granted && !!config?.rules.length && (
            <Action
              label={copy.scan}
              disabled={busy}
              icon="reset"
              onPress={() =>
                run(async () => {
                  report(await Media.scan(), true);
                  update({});
                })
              }
            />
          )}
        </View>
      )}
      {config?.failed && <Label muted>{copy.failed}</Label>}
      {page.length > 0 && (
        <Action
          label={t.back}
          icon="back"
          onPress={() => {
            set({ ...filter, before: page[page.length - 1] || 0 });
            go(page.slice(0, -1));
          }}
        />
      )}
    </View>
  );
  return (
    <View style={s.fill}>
      <View
        style={[
          s.row,
          styles.header,
          styles.rule,
          { borderColor: colors.border, backgroundColor: colors.surface },
        ]}
      >
        <Action icon="back" kind="icon" label={t.back} onPress={back} />
        <Label
          accessibilityRole="header"
          style={[s.fill, s.heading]}
          numberOfLines={2}
        >
          {title}
        </Label>
        {!item && !settings && !incoming && (
          <Action
            icon="settings"
            kind="icon"
            label={copy.settings}
            onPress={() => configure(true)}
          />
        )}
      </View>
      {busy && <Busy />}
      {incoming ? (
        <View style={s.inset}>
          <Card>
            <Label>{copy.receive}</Label>
            <Action
              kind="solid"
              icon="check"
              label={copy.accept}
              disabled={busy}
              onPress={() =>
                run(async () => {
                  const result = await Media.receive(incoming, true);
                  acknowledge();
                  report(result);
                  update(defaults);
                })
              }
            />
            <Action label={t.cancel} disabled={busy} onPress={back} />
          </Card>
        </View>
      ) : item ? (
        <MediaDetail item={item} finish={finish} save={() => save(item.id)} />
      ) : state.error ? (
        <Failure retry={refresh} />
      ) : !config ? (
        <Busy />
      ) : settings ? (
        <MediaSettings
          state={config}
          sources={sources}
          granted={granted}
          refresh={refresh}
          backup={() => save(0)}
        />
      ) : (
        <FlatList
          data={rows.error ? [] : rows.value || []}
          keyExtractor={row => String(row.id)}
          contentContainerStyle={[s.inset, styles.list]}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={controls}
          ListEmptyComponent={
            rows.error ? (
              <Failure retry={refresh} />
            ) : rows.value ? (
              <Card>
                <Label style={s.heading}>{copy.empty}</Label>
                {!scoped && (
                  <>
                    <Label muted>{copy.intro}</Label>
                    <Action
                      icon="settings"
                      label={copy.auto}
                      onPress={() => configure(true)}
                    />
                  </>
                )}
              </Card>
            ) : (
              <Busy />
            )
          }
          renderItem={({ item: row }) => (
            <Pressable accessibilityRole="button" onPress={() => open(row)}>
              <Card style={[s.row, styles.item]}>
                <Artwork item={row} />
                <View style={s.fill}>
                  <Label numberOfLines={1} style={s.bold}>
                    {privateMode ? kindName(copy, row.kind) : row.name}
                  </Label>
                  <Label numberOfLines={2} style={s.caption}>
                    {label(row.pkg)} · {originName(copy, row.source)}
                  </Label>
                  <Label muted style={s.caption}>
                    {formatSize(row.bytes, locale)} ·{' '}
                    {new Date(row.created).toLocaleDateString(locale)}
                  </Label>
                </View>
                {!!row.starred && <Glyph name="star" size={18} />}
              </Card>
            </Pressable>
          )}
          ListFooterComponent={
            rows.value?.length === 32 ? (
              <Action
                label={t.more}
                icon="down"
                onPress={() => {
                  go([...page, filter.before]);
                  set({ ...filter, before: rows.value![31]!.id });
                }}
              />
            ) : undefined
          }
        />
      )}
    </View>
  );
}

import React, { useCallback, useEffect, useState } from 'react';
import { Alert, BackHandler, FlatList, StyleSheet, View } from 'react-native';
import Media, { MediaItem, ImportResult } from '../../native/NativeMedia';
import type { Source } from '../../native/NativeArchive';
import {
  Action,
  Busy,
  Card,
  Failure,
  Label,
  s,
  useResource,
  useTask,
  useTheme,
} from '../../components/ui';
import { MediaDetail } from './MediaDetail';
import { MediaSettings } from './MediaSettings';
import type { Scope } from './MediaRoute';
import { mediaCopy } from './copy';

import { GalleryRow } from './GalleryRow';
import { GalleryControls } from './GalleryControls';
import { useGalleryView, useMediaPage } from './useGalleryView';

const styles = StyleSheet.create({
  indent: { marginStart: 10 },
  header: { paddingHorizontal: 6, minHeight: 60 },
  list: { gap: 8 },
  rule: { borderBottomWidth: StyleSheet.hairlineWidth },
});

export function Gallery({
  scope,
  footer,
  view: stored,
  sources,
  granted,
  revision,
  close,
  incoming,
  acknowledge,
}: {
  scope: Scope;
  footer?: React.ReactElement;
  view?: ReturnType<typeof useGalleryView>;
  sources: Source[];
  granted: boolean;
  revision: number;
  close: () => void;
  incoming: number;
  acknowledge: () => void;
}) {
  const { t, rtl, colors, privateMode } = useTheme();
  const copy = mediaCopy(rtl);
  const task = useTask();
  const [item, open] = useState<MediaItem>();
  const local = useGalleryView(scope);
  const view = stored ?? local;
  const {
    filter,
    settings,
    configure,
    filters,
    expand,
    update,
    reset,
    narrowed,
    previous,
  } = view;
  const [busy, working] = useState(false);
  const listing = !item && !settings && !incoming;
  const list = React.useRef<FlatList<MediaItem>>(null);
  useEffect(() => {
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [filter.before]);
  const state = useResource(
    useCallback(() => Media.state(), []),
    revision,
  );
  const rows = useMediaPage(filter, revision, listing);
  const back = useCallback(() => {
    if (incoming) {
      if (busy) return;
      acknowledge();
      task(() => Media.receive(incoming, false));
      return;
    }
    if (item) open(undefined);
    else if (settings && !scope.settings) configure(false);
    else if (filters) expand(false);
    else close();
  }, [
    busy,
    scope.settings,
    configure,
    expand,
    acknowledge,
    close,
    incoming,
    item,
    settings,
    filters,
    task,
  ]);
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (listing && !filters && filter.before > 0) previous();
      else back();
      return true;
    });
    return () => listener.remove();
  }, [back, listing, filters, filter.before, previous]);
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
  function report(
    { saved, skipped, failed, limited, cancelled }: ImportResult,
    always = false,
  ) {
    if (cancelled) return Alert.alert(copy.title, copy.cancelled);
    if (always || saved + skipped + failed)
      Alert.alert(
        copy.title,
        [
          copy.saved + ' · ' + saved,
          copy.skipped + ' · ' + skipped,
          copy.errors + ' · ' + failed,
          limited ? copy.quotaError : failed ? copy.failed : '',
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
    <GalleryControls
      {...{ view, config, scoped, sources, granted, busy }}
      pick={() =>
        run(async () => {
          const result = await Media.pick();
          report(result);
          if (result.saved) reset();
        })
      }
      scan={() =>
        run(async () => {
          report(await Media.scan(), true);
          update({});
        })
      }
    />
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
        {(!footer || !listing) && (
          <Action icon="back" kind="icon" label={t.back} onPress={back} />
        )}
        <Label
          accessibilityRole="header"
          style={[
            s.fill,
            footer && listing ? s.title : s.heading,
            footer && listing && styles.indent,
          ]}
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
                  if (result.saved) reset();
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
          ref={list}
          data={rows.error ? [] : rows.value?.slice(0, 32) || []}
          keyExtractor={row => String(row.id)}
          contentContainerStyle={[s.inset, styles.list]}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={controls}
          ListEmptyComponent={
            rows.error ? (
              <Failure retry={refresh} />
            ) : rows.value &&
              (narrowed ||
                filter.query ||
                filter.favorite ||
                filter.before > 0) ? (
              <Card>
                <Label>{t.noResults}</Label>
                <Action label={t.reset} icon="reset" onPress={reset} />
              </Card>
            ) : rows.value ? (
              <Card>
                <Label style={s.heading}>{copy.empty}</Label>
                {!scoped && !config.rules.length && (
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
            <GalleryRow row={row} open={open} label={label(row.pkg)} />
          )}
          ListFooterComponent={
            rows.value?.length === 33 ? (
              <Action
                label={t.more}
                icon="down"
                onPress={() => view.next(rows.value![31]!.id)}
              />
            ) : undefined
          }
        />
      )}
      {listing && footer}
    </View>
  );
}

import React, { useState, useRef } from 'react';
import { dayLabel } from './dates';
import { View, FlatList, StyleSheet } from 'react-native';
import {
  Action,
  Busy,
  Failure,
  Glyph,
  Label,
  s,
  Search,
  useTheme,
} from '../../components/ui';
import { useReading } from './useReading';
import { useSelection } from './useSelection';
import { Categories } from './Categories';
import { Sources } from './Sources';
import Native, {
  Entry,
  Source,
  Status,
  Thread,
} from '../../native/NativeArchive';
import { Access } from '../permissions/Access';
import { ArchiveRow } from './ArchiveRow';
import { initial, SearchFilters } from './SearchFilters';
import { useArchivePages } from './useArchivePages';

const styles = StyleSheet.create({
  rail: { position: 'absolute', end: 0, bottom: 6, gap: 4 },
  compact: { gap: 5 },
  railSpace: { paddingBottom: 110 },
});
export function Archive({
  mode,
  autoRead = false,
  threadChanged,
  thread,
  status,
  sources,
  open,
  choose,
  revision,
}: {
  mode: 'home' | 'find' | 'saved' | 'chats';
  thread?: Thread;
  autoRead?: boolean;
  threadChanged?: (thread: Thread) => void;
  status: Status;
  sources: Source[];
  open: (entry: Entry) => void;
  choose: () => void;
  revision: number;
}) {
  const { t, locale, compact } = useTheme();
  const [anchor, setAnchor] = useState(0);
  const visible = useRef(
    ({
      viewableItems,
    }: {
      viewableItems: ReadonlyArray<{ item: Entry; index?: number | null }>;
    }) => {
      const first = viewableItems[0];
      setAnchor((first?.index ?? 0) > 1 ? first!.item.posted : 0);
    },
  ).current;
  async function jump() {
    const day = await Native.pickDate(anchor || Date.now());
    if (day != null) edit({ ...options, range: 'anytime', from: day, to: day });
  }
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('');
  const [options, edit] = useState(initial);
  const selection = useSelection(mode === 'saved');
  const favorites =
    (mode === 'saved' && !selection.folder) || options.favorites;
  const [first, begin] = useState(thread?.firstUnread || 0);
  const [filters, expand] = useState(false);
  const list = useRef<FlatList<Entry>>(null);
  const normal =
    !!thread &&
    !query &&
    !options.sender &&
    !options.content &&
    !options.favorites &&
    options.range === 'anytime' &&
    !options.from &&
    options.sort === 'newest';
  const since = normal ? first : 0;
  const inverted = !!thread && !since && !query && options.sort === 'newest';
  const reading = useReading(
    thread,
    autoRead && normal && !filters && !selection.active,
    threadChanged,
  );
  const callbacks = useRef([
    {
      viewabilityConfig: { itemVisiblePercentThreshold: 1 },
      onViewableItemsChanged: visible,
    },
    {
      viewabilityConfig: {
        itemVisiblePercentThreshold: 70,
        minimumViewTime: 1100,
      },
      onViewableItemsChanged: reading.viewable,
    },
  ]).current;
  const {
    items,
    busy,
    more,
    error,
    browsing,
    pending,
    refresh,
    retry,
    older,
    earlier,
    hasEarlier,
  } = useArchivePages(
    {
      query,
      source: thread?.packageName ?? source,
      ...options,
      since,
      sort: since ? 'oldest' : options.sort,
      folder: selection.folder,
      favorites,
      thread: thread?.thread,
    },
    revision + selection.version,
    status.revision,
  );
  const firstUnseen =
    since && reading.count ? items.findIndex(reading.unseen) : -1;
  function newest() {
    list.current?.scrollToOffset({ offset: 0, animated: false });
    browsing.current = false;
    refresh();
  }
  const filtered = Boolean(
    query ||
      source ||
      options.favorites ||
      options.from ||
      options.range !== 'anytime' ||
      options.sender ||
      options.content ||
      options.sort !== 'newest',
  );
  const reset = () => {
    setQuery('');
    setSource('');
    edit(initial);
  };
  return (
    <View style={[s.fill, s.inset]}>
      {selection.controls}
      {mode === 'home' && !selection.active && (
        <Categories
          value={options.content}
          select={content => edit({ ...options, content })}
        />
      )}
      {!selection.active && mode !== 'home' && (
        <View style={s.row}>
          <View style={s.fill}>
            <Search
              value={query}
              set={setQuery}
              placeholder={thread ? t.searchThread : t.search}
            />
          </View>
          <Action
            kind="icon"
            icon="filter"
            label={t.filter}
            selected={filters || filtered}
            onPress={() => expand(!filters)}
          />
        </View>
      )}
      {filters && (
        <SearchFilters
          value={options}
          commit={edit}
          close={() => expand(false)}
          saved={mode === 'saved'}
          chat={!!thread}
        />
      )}
      {(!thread || filtered) &&
        (mode !== 'home' || !!options.from) &&
        (filtered || items.length > 0) && (
          <View style={s.row}>
            <Label muted style={[s.fill, s.caption]}>
              {busy
                ? t.loading
                : t.results + ' · ' + (items[0]?.matches ?? 0).toLocaleString()}
            </Label>
            {filtered && (
              <Action label={t.reset} kind="plain" onPress={reset} />
            )}
          </View>
        )}
      {!thread && !selection.active && sources.length > 1 && (
        <Sources sources={sources} source={source} setSource={setSource} />
      )}
      {pending && <Action label={t.showLatest} onPress={newest} />}
      {/* Keep floating controls inside the scrollable area, above the reading bar. */}
      <View style={s.fill}>
        <FlatList
          inverted={inverted}
          ref={list}
          data={items}
          keyExtractor={item => `${item.id}/${item.ordinal}`}
          keyboardShouldPersistTaps="handled"
          key={since ? 'first' : inverted ? 'bottom' : 'top'}
          viewabilityConfigCallbackPairs={callbacks}
          maintainVisibleContentPosition={
            since > (thread?.firstTime ?? 0)
              ? { minIndexForVisible: 1 }
              : undefined
          }
          contentContainerStyle={[
            compact ? styles.compact : s.stack,
            items.length > 6 && styles.railSpace,
          ]}
          refreshing={busy && items.length > 0 && !more}
          onScroll={event => {
            browsing.current = event.nativeEvent.contentOffset.y > 24;
          }}
          scrollEventThrottle={100}
          onEndReached={!error && more && !busy ? older : undefined}
          onEndReachedThreshold={0.45}
          onRefresh={newest}
          ListHeaderComponent={
            hasEarlier && since > (thread?.firstTime ?? 0) ? (
              <Action label={t.earlier} onPress={earlier} disabled={busy} />
            ) : !status.granted || !status.connected || status.failed ? (
              <Access status={status} />
            ) : undefined
          }
          ListEmptyComponent={
            !busy && !error ? (
              <View style={[s.inset, s.center]}>
                <Glyph name="archive" size={48} />
                <Label style={s.heading}>
                  {filtered
                    ? t.noResults
                    : mode === 'saved'
                    ? t.noSaved
                    : t.empty}
                </Label>
                {!filtered && mode !== 'saved' && (
                  <Label style={s.centered} muted>
                    {t.emptyHint}
                  </Label>
                )}
                {(filtered || mode !== 'saved') && (
                  <Action
                    label={filtered ? t.reset : t.choose}
                    onPress={filtered ? reset : choose}
                  />
                )}
              </View>
            ) : undefined
          }
          ListFooterComponent={
            error ? (
              <Failure retry={retry} />
            ) : busy ? (
              <Busy />
            ) : more ? (
              <Action label={t.more} onPress={older} />
            ) : items.length ? (
              <Label muted style={[s.caption, s.centered]}>
                {t.end} · {items.length.toLocaleString(locale)}
              </Label>
            ) : undefined
          }
          renderItem={({ item, index }) => {
            return (
              <ArchiveRow
                query={query}
                bubble={!!thread && !thread.alert}
                showAuthor={!!thread?.isGroup}
                unseen={reading.unseen(item)}
                firstUnread={index === firstUnseen}
                item={item}
                previous={items[inverted ? index + 1 : index - 1]}
                selected={selection.contains(item)}
                toggle={selection.toggle}
                open={selection.active ? selection.toggle : open}
              />
            );
          }}
        />
        {!selection.active && anchor > 0 && items.length > 0 && (
          <View style={styles.rail}>
            <Action label={dayLabel(anchor, locale, t)} onPress={jump} />
            <Action
              kind="solid"
              label={inverted ? t.newest : t.top}
              onPress={() =>
                list.current?.scrollToOffset({ offset: 0, animated: true })
              }
            />
          </View>
        )}
      </View>
      {!!thread && normal && !selection.active && (
        <View style={s.row}>
          {!!reading.count && (
            <View style={s.fill}>
              <Action
                label={t.markAll + ' · ' + reading.count.toLocaleString(locale)}
                onPress={reading.markAll}
              />
            </View>
          )}
          {!!since && (more || items.length > 6) && (
            <Action kind="plain" label={t.newest} onPress={() => begin(0)} />
          )}
          {!since && !!thread.firstUnread && !!reading.count && (
            <Action
              kind="plain"
              label={t.firstUnread}
              onPress={() => begin(thread.firstUnread || 0)}
            />
          )}
        </View>
      )}
    </View>
  );
}

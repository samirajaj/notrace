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
  rail: { position: 'absolute', end: 16, bottom: 10, gap: 4 },
  compact: { gap: 5 },
  railSpace: { paddingBottom: 110 },
});
export function Archive({
  mode,
  thread,
  status,
  sources,
  open,
  choose,
  revision,
}: {
  mode: 'home' | 'find' | 'saved' | 'chats';
  thread?: Thread;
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
  // A chat reads bottom-up. Search results follow the selected order from the top.
  const inverted = !!thread && !query && options.sort === 'newest';
  const [filters, expand] = useState(false);
  const list = useRef<FlatList<Entry>>(null);
  const { items, busy, more, error, browsing, pending, refresh, retry, older } =
    useArchivePages(
      {
        query,
        source: thread?.packageName ?? source,
        ...options,
        folder: selection.folder,
        favorites,
        thread: thread?.thread,
      },
      revision + selection.version,
      status.revision,
    );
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
            <Search value={query} set={setQuery} placeholder={t.search} />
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
      {(mode !== 'home' || !!options.from) &&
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
      <FlatList
        inverted={inverted}
        ref={list}
        data={items}
        keyExtractor={item => `${item.id}/${item.ordinal}`}
        keyboardShouldPersistTaps="handled"
        onViewableItemsChanged={visible}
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
          !status.granted || !status.connected || status.failed ? (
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
              {t.end} · {items.length.toLocaleString()}
            </Label>
          ) : undefined
        }
        renderItem={({ item, index }) => {
          return (
            <ArchiveRow
              query={query}
              bubble={Boolean(thread)}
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
  );
}

import React, { useState, useRef } from 'react';
import { View, FlatList, ScrollView } from 'react-native';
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
import { Sources } from './Sources';
import { Entry, Source, Status, Thread } from '../../native/NativeArchive';
import { Access } from '../permissions/Access';
import { ArchiveRow } from './ArchiveRow';
import { ranges, Range } from './dates';
import { useArchivePages } from './useArchivePages';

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
  const { t } = useTheme();
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('');
  const [favorites, star] = useState(mode === 'saved');
  const [range, setRange] = useState<Range>('anytime');
  const [filters, expand] = useState(false);
  const list = useRef<FlatList<Entry>>(null);
  const { items, busy, more, error, browsing, pending, refresh, retry, older } =
    useArchivePages(
      {
        query,
        source: thread?.packageName ?? source,
        favorites,
        range,
        thread: thread?.thread,
      },
      revision,
      status.revision,
    );
  function newest() {
    list.current?.scrollToOffset({ offset: 0, animated: false });
    browsing.current = false;
    refresh();
  }
  const filtered = Boolean(
    query || source || (mode !== 'saved' && favorites) || range !== 'anytime',
  );
  const reset = () => {
    setQuery('');
    setSource('');
    star(mode === 'saved');
    setRange('anytime');
  };
  return (
    <View style={[s.fill, s.inset]}>
      {mode !== 'home' && (
        <View style={s.row}>
          <View style={s.fill}>
            <Search value={query} set={setQuery} placeholder={t.search} />
          </View>
          <Action
            kind="icon"
            icon="filter"
            label={t.filter}
            selected={filters || range !== 'anytime' || favorites}
            onPress={() => expand(!filters)}
          />
        </View>
      )}
      {filters && (
        <View>
          <ScrollView
            horizontal
            contentContainerStyle={s.row}
            showsHorizontalScrollIndicator={false}
          >
            {mode !== 'saved' && (
              <Action
                label={t.favorites}
                selected={favorites}
                onPress={() => star(!favorites)}
              />
            )}
            {ranges.map(key => (
              <Action
                key={key}
                label={t[key]}
                selected={range === key}
                onPress={() => setRange(key)}
              />
            ))}
            <Action label={t.reset} onPress={reset} />
          </ScrollView>
        </View>
      )}
      {!thread && (
        <Sources sources={sources} source={source} setSource={setSource} />
      )}
      {pending && <Action label={t.showLatest} onPress={newest} />}
      <FlatList
        inverted={Boolean(thread)}
        ref={list}
        data={items}
        keyExtractor={item => `${item.id}/${item.ordinal}`}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.stack}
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
          ) : undefined
        }
        renderItem={({ item, index }) => {
          return (
            <ArchiveRow
              bubble={Boolean(thread)}
              item={item}
              previous={items[thread ? index + 1 : index - 1]}
              open={open}
            />
          );
        }}
      />
    </View>
  );
}

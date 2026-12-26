import React, { useState, useRef } from 'react';
import { ThreadHeader } from './ThreadHeader';
import { View, FlatList, StyleSheet } from 'react-native';
import {
  Action,
  Label,
  s,
  Search,
  useTheme,
  useTask,
} from '../../components/ui';
import { useReading } from './useReading';
import { useSelection } from './useSelection';

import Native, {
  Entry,
  Source,
  Status,
  Thread,
} from '../../native/NativeArchive';
import { Timeline } from './Timeline';
import { initial, SearchFilters } from './SearchFilters';
import { useArchivePages } from './useArchivePages';

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 16, paddingVertical: 4, gap: 4 },
  results: { minHeight: 32 },
});
export function Archive({
  mode,
  context,
  target,
  close,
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
  target?: { item: Entry; query: string };
  close?: () => void;
  context?: (entry: Entry, query: string, chat: Thread) => void;
  autoRead?: boolean;
  threadChanged?: (thread: Thread) => void;
  status: Status;
  sources: Source[];
  open: (entry: Entry) => void;
  choose: () => void;
  revision: number;
}) {
  const { t, locale, colors } = useTheme();
  const task = useTask();
  const [searching, showSearch] = useState(false);
  const [match, focus] = useState(target);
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
    if (day != null) {
      showSearch(true);
      edit({ ...options, range: 'anytime', from: day, to: day });
    }
  }
  const [query, setQuery] = useState('');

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
  const hit = normal && !searching ? match : undefined;
  const since = normal && !searching ? hit?.item.posted ?? first : 0;
  const inverted =
    !!thread && !searching && !since && !query && options.sort === 'newest';
  const reading = useReading(
    thread,
    autoRead && normal && !match && !searching && !filters && !selection.active,
    threadChanged,
  );
  const page = useArchivePages(
    {
      query,
      ...options,
      source: thread?.packageName ?? options.source,
      focus: hit?.item,
      since,
      sort: since ? 'oldest' : options.sort,
      folder: selection.folder,
      favorites,
      thread: thread?.thread,
    },
    revision + selection.version,
    status.revision,
  );
  const { items, busy, browsing, refresh, pending, hasEarlier } = page;
  const firstUnseen =
    since && !hit && reading.count ? items.findIndex(reading.unseen) : -1;
  function newest() {
    list.current?.scrollToOffset({ offset: 0, animated: false });
    browsing.current = false;
    refresh();
  }
  const hasFilters = Boolean(
    options.source ||
      options.favorites ||
      options.from ||
      options.range !== 'anytime' ||
      options.sender ||
      options.content ||
      options.sort !== 'newest',
  );
  const filtered = !!query || hasFilters;
  const reset = () => {
    setQuery('');
    edit(initial);
  };
  const edge = since > 0 || inverted;
  function latest() {
    if (since) {
      focus(undefined);
      begin(0);
    } else if (pending) newest();
    else list.current?.scrollToOffset({ offset: 0, animated: true });
  }
  const request = useRef(0);
  React.useEffect(
    () => () => {
      request.current++;
    },
    [query, options],
  );
  function visit(item: Entry) {
    if (item.ordinal < 0 || (!context && !searching)) {
      open(item);
      return;
    }
    if (thread) {
      focus({ item, query });
      reset();
      showSearch(false);
      return;
    }
    task(async () => {
      const token = ++request.current;
      const chat = await Native.threadFor(item.id);
      if (request.current === token) context?.(item, query, chat);
    });
  }
  const earlierAvailable =
    hasEarlier && !!since && (!!hit || since > (thread?.firstTime ?? 0));
  return (
    <View style={s.fill}>
      {thread && close && threadChanged && (
        <ThreadHeader
          thread={thread}
          update={threadChanged}
          count={reading.count}
          back={close}
          searching={searching}
          search={() => {
            reset();
            showSearch(!searching);
          }}
          first={
            thread.firstUnread && reading.count
              ? () => {
                  focus(undefined);
                  begin(thread.firstUnread || 0);
                  reset();
                  showSearch(false);
                  list.current?.scrollToOffset({ offset: 0, animated: false });
                }
              : undefined
          }
          markAll={reading.markAll}
          jump={() => task(jump)}
        />
      )}
      {(selection.active || !thread || searching || pending) && (
        <View style={[styles.bar, { backgroundColor: colors.surface }]}>
          {selection.controls}
          {!selection.active && (!thread || searching) && (
            <>
              <Search
                value={query}
                set={setQuery}
                autoFocus={mode === 'find' || searching}
                placeholder={thread ? t.searchThread : t.search}
              >
                <Action
                  kind="icon"
                  icon="filter"
                  label={t.filter}
                  selected={filters || hasFilters}
                  onPress={() => expand(true)}
                />
              </Search>
              {filtered && (
                <View style={[s.row, styles.results]}>
                  <Label muted style={[s.fill, s.caption]}>
                    {busy
                      ? t.loading
                      : t.results +
                        ' · ' +
                        (items[0]?.matches ?? 0).toLocaleString(locale)}
                  </Label>
                  {hasFilters && (
                    <Action
                      label={t.reset}
                      kind="icon"
                      icon="reset"
                      onPress={() => edit(initial)}
                    />
                  )}
                </View>
              )}
            </>
          )}
          {pending && (
            <Action
              icon={edge ? 'down' : 'up'}
              label={t.showLatest}
              onPress={() => {
                if (since) latest();
                else newest();
              }}
            />
          )}
        </View>
      )}
      {filters && (
        <SearchFilters
          sources={sources}
          value={options}
          commit={edit}
          close={() => expand(false)}
          saved={mode === 'saved'}
          chat={!!thread}
        />
      )}

      <Timeline
        {...{
          page,
          selection,
          reading,
          visible,
          thread,
          hit,
          query,
          since,
          status,
          filtered,
          reset,
          choose,
          visit,
          mode,
          inverted,
          firstUnseen,
          earlierAvailable,
          latest,
          newest,
          edge,
          anchor,
          list,
        }}
      />
    </View>
  );
}

import React, { useRef } from 'react';
import { View, FlatList, StyleSheet } from 'react-native';
import {
  Action,
  Busy,
  Failure,
  Glyph,
  Label,
  s,
  useTheme,
} from '../../components/ui';
import { Entry, Status, Thread } from '../../native/NativeArchive';
import { Access } from '../permissions/Access';
import { ArchiveRow } from './ArchiveRow';
import type { useSelection } from './useSelection';
import type { useArchivePages } from './useArchivePages';
import type { useReading } from './useReading';
const styles = StyleSheet.create({
  rail: {
    position: 'absolute',
    end: 12,
    bottom: 10,
    borderRadius: 24,
    elevation: 2,
  },
  list: { paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  compact: { gap: 5 },
  railSpace: { paddingBottom: 68 },
});

type Props = {
  page: ReturnType<typeof useArchivePages>;
  selection: ReturnType<typeof useSelection>;
  reading: ReturnType<typeof useReading>;
  visible: (event: {
    viewableItems: ReadonlyArray<{ item: Entry; index?: number | null }>;
  }) => void;
  thread?: Thread;
  hit?: { item: Entry; query: string };
  query: string;
  since: number;
  status: Status;
  filtered: boolean;
  reset: () => void;
  choose: () => void;
  visit: (item: Entry) => void;
  mode: string;
  inverted: boolean;
  firstUnseen: number;
  earlierAvailable: boolean;
  latest: () => void;
  newest: () => void;
  edge: boolean;
  anchor: number;
  list: React.RefObject<FlatList<Entry> | null>;
};
export function Timeline({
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
}: Props) {
  const { t, colors, locale, compact } = useTheme();
  const { items, busy, more, error, browsing, pending, retry, older, earlier } =
    page;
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
  return (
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
          earlierAvailable ? { minIndexForVisible: 1 } : undefined
        }
        contentContainerStyle={[
          styles.list,
          compact && styles.compact,
          !inverted && items.length > 6 && styles.railSpace,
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
          earlierAvailable ? (
            <Action
              kind="icon"
              icon="up"
              label={t.earlier}
              onPress={earlier}
              disabled={busy}
            />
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
              {(filtered || (!thread && mode !== 'saved')) && (
                <Action
                  kind="icon"
                  icon={filtered ? 'reset' : 'apps'}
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
            <Action kind="icon" icon="down" label={t.more} onPress={older} />
          ) : items.length && !thread ? (
            <Label muted style={[s.caption, s.centered]}>
              {t.end} · {items.length.toLocaleString(locale)}
            </Label>
          ) : undefined
        }
        renderItem={({ item, index }) => {
          return (
            <ArchiveRow
              query={hit?.query ?? query}
              target={
                !!hit &&
                hit.item.id === item.id &&
                hit.item.ordinal === item.ordinal
              }
              bubble={!!thread && !thread.alert}
              showAuthor={!!thread?.isGroup}
              unseen={reading.unseen(item)}
              firstUnread={index === firstUnseen}
              item={item}
              previous={items[inverted ? index + 1 : index - 1]}
              selected={selection.contains(item)}
              toggle={selection.toggle}
              open={selection.active ? selection.toggle : visit}
            />
          );
        }}
      />
      {!selection.active &&
        !pending &&
        (!!anchor || (!!since && (more || items.length > 6))) &&
        items.length > 0 && (
          <View style={[styles.rail, { backgroundColor: colors.surface }]}>
            <Action
              kind="icon"
              icon={edge ? 'down' : 'up'}
              label={edge ? t.newest : t.top}
              onPress={latest}
            />
          </View>
        )}
    </View>
  );
}

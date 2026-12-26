import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, View, Pressable, StyleSheet } from 'react-native';
import {
  Action,
  Busy,
  Failure,
  Label,
  Glyph,
  s,
  useTheme,
} from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import Native, { Thread, Source, Status } from '../../native/NativeArchive';
import { Access } from '../permissions/Access';
import { InboxTools, InboxFilter } from './InboxTools';
import { ThreadRow } from './ThreadRow';

const styles = StyleSheet.create({
  group: { paddingHorizontal: 16, minHeight: 56, paddingTop: 6, gap: 12 },
  end: { paddingBottom: 12 },
});
type Props = {
  sources: Source[];
  status: Status;
  choose: () => void;
  open: (thread: Thread) => void;
  revision: number;
  search: () => void;
  archive: () => void;
  grouped: boolean;
  order: (grouped: boolean) => void;
};

export function Threads({
  sources,
  status,
  choose,
  open,
  revision,
  search,
  archive,
  grouped,
  order,
}: Props) {
  const { t, colors } = useTheme();
  const [filter, apply] = useState<InboxFilter>('all');
  const [folded, fold] = useState<string[]>([]);
  const [source, select] = useState('');
  const [offset, next] = useState(0);
  const [items, setItems] = useState<Thread[]>([]);
  const [more, setMore] = useState(false);
  const [busy, loading] = useState(true);
  const [error, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => next(0), [revision, grouped]);
  useEffect(() => {
    let live = true;
    loading(true);
    fail(false);
    const timer = setTimeout(() => {
      Native.threads(source, '', offset, filter)
        .then(page => {
          if (!live) return;
          setItems(prev =>
            offset ? prev.slice(0, offset).concat(page) : page,
          );
          setMore(page.length === 40);
        })
        .catch(() => live && fail(true))
        .finally(() => live && loading(false));
    }, 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [grouped, source, offset, revision, attempt, filter]);
  const rows = useMemo(
    () =>
      items.flatMap((item, i) => {
        const header =
          grouped && items[i - 1]?.packageName !== item.packageName;
        return [
          ...(header ? [{ item, header: true }] : []),
          ...(!grouped || !folded.includes(item.packageName)
            ? [{ item, header: false }]
            : []),
        ];
      }),
    [grouped, items, folded],
  );
  const reset = () => {
    next(0);
    fold([]);
  };
  return (
    <View
      style={[
        s.fill,
        { backgroundColor: grouped ? colors.background : colors.surface },
      ]}
    >
      <InboxTools
        archive={archive}
        choose={choose}
        grouped={grouped}
        order={v => {
          reset();
          order(v);
        }}
        search={search}
        filter={filter}
        setFilter={v => {
          reset();
          apply(v);
        }}
        source={source}
        sources={sources}
        setSource={v => {
          reset();
          select(v);
        }}
      />
      <FlatList
        key={JSON.stringify([source, filter, grouped])}
        data={rows}
        contentContainerStyle={styles.end}
        ListHeaderComponent={
          !status.granted || !status.connected || status.failed ? (
            <Access status={status} />
          ) : undefined
        }
        onEndReached={() => {
          if (more && !busy && !error) next(items.length);
        }}
        onEndReachedThreshold={0.4}
        keyExtractor={({ item, header }) =>
          item.packageName + (header ? '' : '/' + item.thread)
        }
        ListEmptyComponent={
          !busy && !error ? (
            <View style={s.inset}>
              <Label style={s.centered} muted>
                {source || filter !== 'all' ? t.noResults : t.emptyHint}
              </Label>
              <Action label={t.choose} onPress={choose} />
            </View>
          ) : undefined
        }
        ListFooterComponent={
          busy ? (
            <Busy />
          ) : error ? (
            <Failure retry={() => retry(attempt + 1)} />
          ) : more ? (
            <Action
              kind="icon"
              icon="down"
              label={t.more}
              onPress={() => next(items.length)}
            />
          ) : undefined
        }
        renderItem={({ item: { item, header } }) => {
          if (!header)
            return <ThreadRow grouped={grouped} item={item} open={open} />;
          const pkg = item.packageName;
          const closed = folded.includes(pkg);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: !closed }}
              style={[s.row, styles.group]}
              onPress={() =>
                fold(closed ? folded.filter(p => p !== pkg) : [...folded, pkg])
              }
            >
              <Avatar pkg={pkg} appIcon={item.appIcon} size={34} />
              <Label style={[s.bold, s.fill]}>{item.label}</Label>
              <Glyph
                name={closed ? 'expand' : 'up'}
                size={18}
                color={colors.textSecondary}
              />
            </Pressable>
          );
        }}
      />
    </View>
  );
}

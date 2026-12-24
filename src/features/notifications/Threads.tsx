import React, { useEffect, useState } from 'react';
import { FlatList, View, ScrollView } from 'react-native';
import {
  Action,
  Busy,
  Failure,
  Label,
  Search,
  s,
  useTheme,
} from '../../components/ui';
import Native, { Thread, Source, Status } from '../../native/NativeArchive';
import { Access } from '../permissions/Access';
import { Sources } from './Sources';
import { ThreadRow } from './ThreadRow';

export function Threads({
  sources,
  status,
  choose,
  open,
  revision,
}: {
  sources: Source[];
  status: Status;
  choose: () => void;
  open: (thread: Thread) => void;
  revision: number;
}) {
  const { t } = useTheme();
  const [filter, apply] = useState('all');
  const [query, search] = useState('');
  const [source, select] = useState('');
  const [offset, next] = useState(0);
  const [items, setItems] = useState<Thread[]>([]);
  const [more, setMore] = useState(false);
  const [busy, loading] = useState(true);
  const [error, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => next(0), [revision]);
  useEffect(() => {
    let live = true;
    loading(true);
    fail(false);
    const timer = setTimeout(
      () => {
        Native.threads(source, query, offset, filter)
          .then(page => {
            if (!live) return;
            setItems(prev =>
              offset ? prev.slice(0, offset).concat(page) : page,
            );
            setMore(page.length === 40);
          })
          .catch(() => live && fail(true))
          .finally(() => live && loading(false));
      },
      query ? 200 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, source, offset, revision, attempt, filter]);
  return (
    <View style={[s.fill, s.inset]}>
      <Search
        value={query}
        set={value => {
          search(value);
          next(0);
        }}
        placeholder={t.findPeople}
      />
      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.row}
        >
          {(['all', 'unread', 'groups', 'alerts', 'chats'] as const).map(f => (
            <Action
              key={f}
              selected={filter === f}
              label={t[f]}
              onPress={() => {
                apply(f);
                next(0);
              }}
            />
          ))}
        </ScrollView>
      </View>
      {sources.length > 1 && (
        <Sources
          sources={sources}
          source={source}
          setSource={value => {
            select(value);
            next(0);
          }}
        />
      )}
      <FlatList
        data={items}
        ListHeaderComponent={
          !status.granted || !status.connected || status.failed ? (
            <Access status={status} />
          ) : undefined
        }
        onEndReached={() => {
          if (more && !busy && !error) next(items.length);
        }}
        onEndReachedThreshold={0.4}
        keyExtractor={item => item.packageName + '/' + item.thread}
        ListEmptyComponent={
          !busy && !error ? (
            <View style={s.inset}>
              <Label style={s.centered} muted>
                {query || source || filter !== 'all'
                  ? t.noResults
                  : t.emptyHint}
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
            <Action label={t.more} onPress={() => next(items.length)} />
          ) : undefined
        }
        renderItem={({ item }) => <ThreadRow item={item} open={open} />}
      />
    </View>
  );
}

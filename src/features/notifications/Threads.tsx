import React, { useEffect, useState } from 'react';
import { FlatList, View, Pressable } from 'react-native';
import {
  Action,
  AppIcon,
  Busy,
  Card,
  Failure,
  Label,
  Search,
  s,
  useTheme,
} from '../../components/ui';
import Native, { Thread, Source } from '../../native/NativeArchive';
import { hiddenPreview } from './Categories';
import { Sources } from './Sources';
import { dayLabel } from './dates';

export function Threads({
  sources,
  open,
  revision,
}: {
  sources: Source[];
  open: (thread: Thread) => void;
  revision: number;
}) {
  const { t, locale, colors, privateMode } = useTheme();
  const [query, search] = useState('');
  const [source, select] = useState('');
  const [offset, next] = useState(0);
  const [items, setItems] = useState<Thread[]>([]);
  const [more, setMore] = useState(false);
  const [busy, loading] = useState(true);
  const [error, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    loading(true);
    fail(false);
    const timer = setTimeout(
      () => {
        Native.threads(source, query, offset, 'chats')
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
  }, [query, source, offset, revision, attempt]);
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
      <Sources
        sources={sources}
        source={source}
        setSource={value => {
          select(value);
          next(0);
        }}
      />
      <FlatList
        data={items}
        contentContainerStyle={s.stack}
        keyExtractor={item => item.packageName + '/' + item.thread}
        ListEmptyComponent={
          !busy && !error ? (
            <Label style={s.centered} muted>
              {query || source ? t.noResults : t.noChats}
            </Label>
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
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" onPress={() => open(item)}>
            <Card style={s.row}>
              <AppIcon pkg={item.packageName} />
              <View style={s.fill}>
                <View style={s.row}>
                  <Label style={[s.bold, s.fill]} numberOfLines={1}>
                    {hiddenPreview(item.kind, privateMode)
                      ? item.label
                      : item.name}
                  </Label>
                  <Label style={s.caption} muted>
                    {dayLabel(item.lastTime, locale, t)}
                  </Label>
                </View>
                <Label muted numberOfLines={1}>
                  {hiddenPreview(item.kind, privateMode)
                    ? t.hiddenPreview
                    : item.preview || t.noContent}
                </Label>
                <View style={s.row}>
                  <Label
                    style={[s.caption, s.fill, { color: colors.primary }]}
                    numberOfLines={1}
                  >
                    {item.label}
                    {item.pinned ? ' · ' + t.pinned : ''}
                    {item.excluded ? ' · ' + t.paused : ''}
                  </Label>
                  <Label style={[s.caption, s.bold]}>
                    {t.messages} · {item.total.toLocaleString(locale)}
                  </Label>
                </View>
              </View>
            </Card>
          </Pressable>
        )}
      />
    </View>
  );
}

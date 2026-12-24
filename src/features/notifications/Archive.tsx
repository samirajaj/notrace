import React, { useState, useRef } from 'react';
import { View, FlatList, ScrollView, Pressable } from 'react-native';
import {
  Action,
  AppIcon,
  Busy,
  Card,
  Failure,
  Glyph,
  Label,
  s,
  Search,
  useTheme,
} from '../../components/ui';
import { Entry, Source, Status } from '../../native/NativeArchive';
import { Access } from '../permissions/Access';
import { ranges, Range, dayLabel } from './dates';
import { useArchivePages } from './useArchivePages';

export function Archive({
  status,
  sources,
  open,
  choose,
  revision,
}: {
  status: Status;
  sources: Source[];
  open: (entry: Entry) => void;
  choose: () => void;
  revision: number;
}) {
  const { t, locale, colors } = useTheme();
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('');
  const [favorites, star] = useState(false);
  const [range, setRange] = useState<Range>('anytime');
  const [filters, expand] = useState(false);
  const list = useRef<FlatList<Entry>>(null);
  const { items, busy, more, error, browsing, pending, refresh, retry, older } =
    useArchivePages(
      { query, source, favorites, range },
      revision,
      status.revision,
    );
  function newest() {
    list.current?.scrollToOffset({ offset: 0, animated: false });
    browsing.current = false;
    refresh();
  }
  const filtered = Boolean(query || source || favorites || range !== 'anytime');
  const reset = () => {
    setQuery('');
    setSource('');
    star(false);
    setRange('anytime');
  };
  return (
    <View style={[s.fill, s.inset]}>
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
      {filters && (
        <View>
          <ScrollView
            horizontal
            contentContainerStyle={s.row}
            showsHorizontalScrollIndicator={false}
          >
            <Action
              label={t.favorites}
              selected={favorites}
              onPress={() => star(!favorites)}
            />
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
      {sources.length > 0 && (
        <View>
          <ScrollView
            horizontal
            contentContainerStyle={s.row}
            showsHorizontalScrollIndicator={false}
          >
            <Action
              label={t.all}
              selected={!source}
              onPress={() => setSource('')}
            />
            {sources.map(app => (
              <Action
                key={app.packageName}
                label={app.label}
                selected={source === app.packageName}
                onPress={() => setSource(app.packageName)}
              />
            ))}
          </ScrollView>
        </View>
      )}
      {pending && <Action label={t.showLatest} onPress={newest} />}
      <FlatList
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
                {filtered ? t.noResults : t.empty}
              </Label>
              {!filtered && (
                <Label style={s.centered} muted>
                  {t.emptyHint}
                </Label>
              )}
              <Action
                label={filtered ? t.reset : t.choose}
                onPress={filtered ? reset : choose}
              />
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
          const day = dayLabel(item.posted, locale, t),
            previous = items[index - 1];
          const title =
            item.ordinal < 0
              ? item.title
              : [
                  ...new Set([item.conversation, item.sender].filter(Boolean)),
                ].join(' · ') || item.title;
          const body = item.ordinal < 0 ? item.body : item.messageBody;
          return (
            <View style={s.stack}>
              {(!previous || day !== dayLabel(previous.posted, locale, t)) && (
                <Label accessibilityRole="header" style={s.heading}>
                  {day}
                </Label>
              )}
              <Pressable
                accessibilityRole="button"
                onPress={() => open(item)}
                style={({ pressed }) => pressed && s.faded}
              >
                <Card style={s.row}>
                  <AppIcon pkg={item.packageName} />
                  <View style={s.fill}>
                    <View style={s.row}>
                      <Label numberOfLines={1} style={[s.bold, s.fill]}>
                        {item.label}
                      </Label>
                      {Boolean(item.favorite) && (
                        <Label
                          accessibilityLabel={t.favorites}
                          style={{ color: colors.primary }}
                        >
                          ★
                        </Label>
                      )}
                      <Label style={s.caption} muted>
                        {new Date(item.posted).toLocaleTimeString(locale, {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Label>
                    </View>
                    {Boolean(title) && <Label numberOfLines={1}>{title}</Label>}
                    <Label muted numberOfLines={2}>
                      {body || t.noContent}
                    </Label>
                  </View>
                </Card>
              </Pressable>
            </View>
          );
        }}
      />
    </View>
  );
}

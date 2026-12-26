import { Sheet } from '../../components/Sheet';
import { Disclosure } from '../../components/Disclosure';
import { SourceChoices } from './SourceChoices';
import { Source } from '../../native/NativeArchive';
import React, { useState } from 'react';
import { View, ScrollView } from 'react-native';
import { s, Action, useTheme, Search, useTask } from '../../components/ui';
import { kinds } from './Categories';
import Native from '../../native/NativeArchive';
import { Range, ranges } from './dates';

export type Selection = {
  source: string;
  range: Range;
  from?: number;
  to?: number;
  sender: string;
  content: string;
  sort: string;
  favorites: boolean;
};
export const initial: Selection = {
  source: '',
  range: 'anytime',
  sender: '',
  content: '',
  sort: 'newest',
  favorites: false,
};
const types = [
  'all',
  'chats',
  'alerts',
  'links',
  'numbers',
  'picture',
] as const;
const order = ['newest', 'oldest', 'relevant'] as const;

export function SearchFilters({
  value,
  commit,
  close,
  saved,
  chat,
  sources,
}: {
  value: Selection;
  commit: (options: Selection) => void;
  close: () => void;
  saved: boolean;
  chat: boolean;
  sources: Source[];
}) {
  const task = useTask();
  const { t, locale, categories } = useTheme();
  const [draft, setDraft] = useState(value);
  const edit = (change: Partial<Selection>) =>
    setDraft(prev => ({ ...prev, ...change }));
  async function pick(start: boolean) {
    const day = await Native.pickDate(
      (start ? draft.from : draft.to) ?? Date.now(),
    );
    if (day == null) return;
    // Keep both boundaries inclusive in the picker.
    if (start)
      edit({ range: 'anytime', from: day, to: Math.max(day, draft.to ?? day) });
    else
      edit({
        range: 'anytime',
        from: Math.min(day, draft.from ?? day),
        to: day,
      });
  }
  return (
    <Sheet
      title={t.filter}
      close={close}
      tools={
        <Action
          label={t.reset}
          icon="reset"
          kind="icon"
          onPress={() => setDraft(initial)}
        />
      }
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={s.stack}
      >
        <Search
          value={draft.sender}
          set={sender => edit({ sender })}
          placeholder={t.sender}
        />
        {!chat && sources.length > 0 && (
          <Disclosure
            icon="apps"
            title={t.appFilter}
            summary={
              sources.find(x => x.packageName === draft.source)?.label ||
              t.allApps
            }
          >
            <SourceChoices
              sources={sources}
              current={draft.source}
              choose={source => edit({ source })}
            />
          </Disclosure>
        )}
        <Disclosure
          title={t.order}
          icon="list"
          summary={t[order.find(key => key === draft.sort) ?? 'newest']}
        >
          <View style={[s.row, s.wrap]}>
            {order.map(key => (
              <Action
                key={key}
                label={t[key]}
                selected={draft.sort === key}
                onPress={() => edit({ sort: key })}
              />
            ))}
          </View>
        </Disclosure>
        <Disclosure
          title={t.content}
          icon="filter"
          summary={
            t[[...types, ...kinds].find(key => key === draft.content) ?? 'all']
          }
        >
          <View style={[s.row, s.wrap]}>
            {[...types, ...(categories ? kinds : [])]
              .filter(key => !chat || !['alerts', 'chats'].includes(key))
              .map(key => (
                <Action
                  key={key}
                  label={t[key]}
                  selected={(draft.content || 'all') === key}
                  onPress={() => edit({ content: key === 'all' ? '' : key })}
                />
              ))}
            {!saved && (
              <Action
                label={t.favorites}
                selected={draft.favorites}
                onPress={() => edit({ favorites: !draft.favorites })}
              />
            )}
          </View>
        </Disclosure>
        <Disclosure
          title={t.period}
          icon="calendar"
          summary={
            draft.from
              ? new Date(draft.from).toLocaleDateString(locale)
              : t[draft.range]
          }
        >
          <View style={[s.row, s.wrap]}>
            {ranges.map(key => (
              <Action
                key={key}
                label={t[key]}
                selected={!draft.from && draft.range === key}
                onPress={() =>
                  edit({ range: key, from: undefined, to: undefined })
                }
              />
            ))}
          </View>
          <View style={[s.row, s.wrap]}>
            <Action
              label={
                t.from +
                (draft.from
                  ? ' · ' + new Date(draft.from).toLocaleDateString(locale)
                  : '')
              }
              onPress={() => task(() => pick(true))}
            />
            <Action
              label={
                t.to +
                (draft.to
                  ? ' · ' + new Date(draft.to).toLocaleDateString(locale)
                  : '')
              }
              onPress={() => task(() => pick(false))}
            />
          </View>
        </Disclosure>
      </ScrollView>
      <Action
        kind="solid"
        label={t.apply}
        onPress={() => {
          commit(draft);
          close();
        }}
      />
    </Sheet>
  );
}

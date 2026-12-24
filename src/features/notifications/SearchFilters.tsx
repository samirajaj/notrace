import { useSafeAreaInsets } from 'react-native-safe-area-context';
import React, { useState } from 'react';
import { Modal, View, ScrollView, StyleSheet } from 'react-native';
import { s, Label, Action, useTheme, Search } from '../../components/ui';
import { kinds } from './Categories';
import Native from '../../native/NativeArchive';
import { Range, ranges } from './dates';

export type Selection = {
  range: Range;
  from?: number;
  to?: number;
  sender: string;
  content: string;
  sort: string;
  favorites: boolean;
};
export const initial: Selection = {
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
const styles = StyleSheet.create({
  sheet: { maxHeight: '90%', borderTopStartRadius: 24, borderTopEndRadius: 24 },
  shade: { flex: 1, justifyContent: 'flex-end' },
});

export function SearchFilters({
  value,
  commit,
  close,
  saved,
  chat,
}: {
  value: Selection;
  commit: (options: Selection) => void;
  close: () => void;
  saved: boolean;
  chat: boolean;
}) {
  const { bottom } = useSafeAreaInsets();
  const { t, colors, rtl, locale, categories } = useTheme();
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
    <Modal transparent animationType="slide" onRequestClose={close}>
      <View
        style={[
          styles.shade,
          rtl ? s.rtl : s.ltr,
          { backgroundColor: colors.text + '44' },
        ]}
      >
        <View
          style={[
            styles.sheet,
            s.inset,
            { backgroundColor: colors.surface, paddingBottom: bottom + 12 },
          ]}
        >
          <View style={s.row}>
            <Label style={[s.heading, s.fill]}>{t.filter}</Label>
            <Action
              kind="plain"
              label={t.reset}
              onPress={() => setDraft(initial)}
            />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={s.stack}
          >
            <Search
              value={draft.sender}
              set={sender => edit({ sender })}
              placeholder={t.sender}
            />
            <Label style={s.bold}>{t.order}</Label>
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
            <Label style={s.bold}>{t.content}</Label>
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
            <Label style={s.bold}>{t.period}</Label>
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
                onPress={() => pick(true)}
              />
              <Action
                label={
                  t.to +
                  (draft.to
                    ? ' · ' + new Date(draft.to).toLocaleDateString(locale)
                    : '')
                }
                onPress={() => pick(false)}
              />
            </View>
          </ScrollView>
          <View style={s.row}>
            <Action label={t.cancel} onPress={close} />
            <View style={s.fill}>
              <Action
                kind="solid"
                label={t.apply}
                onPress={() => {
                  commit(draft);
                  close();
                }}
              />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

import React, { useState } from 'react';
import { Modal, View, ScrollView, StyleSheet } from 'react-native';
import { s, Label, Action, useTheme, Search } from '../../components/ui';
import { Range, ranges } from './dates';

export type Selection = {
  range: Range;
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
  const { t, colors, rtl } = useTheme();
  const [draft, setDraft] = useState(value);
  const edit = (change: Partial<Selection>) =>
    setDraft(prev => ({ ...prev, ...change }));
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
          style={[styles.sheet, s.inset, { backgroundColor: colors.surface }]}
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
              {types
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
                  selected={draft.range === key}
                  onPress={() => edit({ range: key })}
                />
              ))}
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

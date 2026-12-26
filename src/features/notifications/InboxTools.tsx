import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Action, Glyph, Label, s, useTheme } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import { TabStrip } from '../../components/TabStrip';
import { Source } from '../../native/NativeArchive';
import { SourceChoices } from './SourceChoices';

const styles = StyleSheet.create({
  field: { paddingStart: 14, paddingEnd: 4, borderRadius: 16 },
  prompt: { minHeight: 48 },
  tools: { paddingHorizontal: 16, paddingTop: 6 },
  text: { fontSize: 15 },
});
const keys = ['all', 'unread', 'groups', 'alerts'] as const;
export type InboxFilter = (typeof keys)[number] | 'chats';
type Props = {
  filter: InboxFilter;
  setFilter: (key: InboxFilter) => void;
  source: string;
  sources: Source[];
  setSource: (value: string) => void;
  grouped: boolean;
  order: (grouped: boolean) => void;
  search: () => void;
  archive: () => void;
  choose: () => void;
};
export function InboxTools({
  filter,
  setFilter,
  source,
  sources,
  setSource,
  grouped,
  order,
  search,
  archive,
  choose,
}: Props) {
  const { t, colors, large } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const narrow = large || width / fontScale < 345;
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const labels = [t.all, t.unread, t.groups, t.shortAlerts];
  const active = sources.find(a => a.packageName === source);
  const select = (value: string) => {
    setSource(value);
    close();
  };
  const go = (fn: () => void) => {
    close();
    fn();
  };
  return (
    <View style={[styles.tools, { backgroundColor: colors.surface }]}>
      <View
        style={[s.row, styles.field, { backgroundColor: colors.surfaceMuted }]}
      >
        <Pressable
          accessibilityRole="search"
          accessibilityLabel={t.findPeople}
          onPress={search}
          style={[s.row, s.fill, styles.prompt]}
        >
          <Glyph name="search" color={colors.textSecondary} />
          <Label muted style={[s.fill, !large && styles.text]}>
            {narrow ? t.find : t.findPeople}
          </Label>
        </Pressable>
        <Action
          kind="icon"
          icon="filter"
          label={t.filter}
          selected={!!source || grouped || filter === 'chats'}
          onPress={() => setOpen(true)}
        />
      </View>
      {(active || filter === 'chats') && (
        <View style={s.row}>
          <Label style={[s.fill, s.caption]}>
            {[active?.label, filter === 'chats' && t.chats]
              .filter(Boolean)
              .join(' · ')}
          </Label>
          <Action
            kind="icon"
            icon="close"
            label={t.reset}
            onPress={() => {
              setFilter('all');
              setSource('');
            }}
          />
        </View>
      )}
      <TabStrip
        items={labels}
        icons={narrow ? ['list', 'mail', 'people', 'bell'] : undefined}
        current={filter === 'chats' ? '' : labels[keys.indexOf(filter)]!}
        change={label => setFilter(keys[labels.indexOf(label)]!)}
      />
      {open && (
        <Sheet
          title={t.filter}
          close={close}
          tools={
            <>
              <Action
                kind="icon"
                icon="apps"
                label={t.monitoring}
                onPress={() => go(choose)}
              />
              <Action
                kind="icon"
                icon="archive"
                label={t.archive}
                onPress={() => go(archive)}
              />
            </>
          }
        >
          <ScrollView contentContainerStyle={s.stack}>
            <View style={[s.row, s.wrap]}>
              <Action
                label={t.recent}
                icon="list"
                selected={!grouped}
                onPress={() => go(() => order(false))}
              />
              <Action
                label={t.grouped}
                icon="apps"
                selected={grouped}
                onPress={() => go(() => order(true))}
              />
            </View>
            <Action
              label={t.chats}
              icon="chat"
              selected={filter === 'chats'}
              onPress={() =>
                go(() => setFilter(filter === 'chats' ? 'all' : 'chats'))
              }
            />
            <Label style={s.bold}>{t.appFilter}</Label>
            <SourceChoices sources={sources} current={source} choose={select} />
          </ScrollView>
        </Sheet>
      )}
    </View>
  );
}

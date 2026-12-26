import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar } from '../../components/Avatar';
import { Action, Label, s, useTheme } from '../../components/ui';

import { hiddenPreview } from './Categories';
import { ChatActions, ThreadActions } from './ThreadActions';

const styles = StyleSheet.create({
  header: { paddingHorizontal: 6, minHeight: 64, gap: 6 },
  avatar: { marginEnd: 4 },
});
type Props = ChatActions & {
  back: () => void;
  search: () => void;
  searching: boolean;
};
export function ThreadHeader({ back, search, searching, ...actions }: Props) {
  const { thread } = actions;
  const { t, colors, privateMode, locale } = useTheme();
  const hidden = hiddenPreview(thread.kind, privateMode);
  const name = hidden ? thread.label : thread.name;
  const photo =
    hidden || thread.alert
      ? null
      : thread.isGroup
      ? thread.largeIcon
      : thread.portrait || thread.largeIcon;
  return (
    <View style={[s.row, styles.header, { backgroundColor: colors.surface }]}>
      <Action kind="icon" icon="back" label={t.back} onPress={back} />
      <View style={styles.avatar}>
        <Avatar
          size={40}
          pkg={thread.packageName}
          appIcon={thread.appIcon}
          name={!hidden && !thread.alert ? name : null}
          image={photo}
        />
      </View>
      <View style={s.fill}>
        <Label accessibilityRole="header" style={s.heading} numberOfLines={1}>
          {name}
        </Label>
        <Label muted style={s.caption} numberOfLines={2}>
          {[
            name !== thread.label && thread.label,
            thread.total.toLocaleString(locale) +
              ' ' +
              (thread.alert ? t.alerts : t.messages),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Label>
      </View>
      <Action
        label={searching ? t.close : t.searchThread}
        kind="icon"
        icon={searching ? 'close' : 'search'}
        onPress={search}
      />
      <ThreadActions {...actions} />
    </View>
  );
}

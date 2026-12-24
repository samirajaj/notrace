import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Avatar } from '../../components/Avatar';
import { Label, s, useTheme } from '../../components/ui';
import { Thread } from '../../native/NativeArchive';
import { hiddenPreview } from './Categories';
import { dayLabel } from './dates';

const styles = StyleSheet.create({
  row: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  compact: { paddingVertical: 8 },
  line: { gap: 4 },
  side: { alignItems: 'flex-end', gap: 4 },
  badge: {
    minWidth: 24,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 20,
  },
  name: { flexShrink: 1 },
  sub: { fontSize: 14 },
});
export function ThreadRow({
  item,
  open,
}: {
  item: Thread;
  open: (thread: Thread) => void;
}) {
  const { colors, locale, privateMode, t, compact } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < 340;
  const hidden = hiddenPreview(item.kind, privateMode);
  const unread = item.unread || 0;
  const name = hidden ? item.label : item.name;
  const sender =
    item.isGroup && item.sender && item.sender !== name
      ? item.sender + ' · '
      : '';
  const time =
    dayLabel(item.lastTime, locale, t) === t.today
      ? new Date(item.lastTime).toLocaleTimeString(locale, {
          hour: '2-digit',
          minute: '2-digit',
        })
      : dayLabel(item.lastTime, locale, t);
  const source = [
    name !== item.label ? item.label : '',
    item.pinned ? t.pinned : '',
    item.excluded ? t.paused : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => open(item)}
      style={({ pressed }) => [
        s.row,
        styles.row,
        compact && styles.compact,
        {
          backgroundColor: pressed ? colors.selected : colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Avatar
        pkg={item.packageName}
        appIcon={item.appIcon}
        size={compact ? 40 : 48}
        name={!hidden && !item.alert ? name : null}
        image={
          hidden || item.alert
            ? null
            : item.isGroup
            ? item.largeIcon
            : item.portrait || item.largeIcon
        }
      />
      <View style={[s.fill, styles.line]}>
        <View style={narrow ? styles.line : s.row}>
          <Label style={[s.bold, styles.name]} numberOfLines={1}>
            {name}
          </Label>
          {!!source && (
            <Label
              numberOfLines={1}
              style={[s.caption, styles.name, { color: colors.primary }]}
            >
              {source}
            </Label>
          )}
        </View>
        <Label
          muted={!unread}
          numberOfLines={narrow ? 2 : 1}
          style={[styles.sub, !!unread && s.bold]}
        >
          {hidden ? t.hiddenPreview : sender + (item.preview || t.noContent)}
        </Label>
      </View>
      <View style={styles.side}>
        <Label muted style={[s.caption, !!unread && { color: colors.primary }]}>
          {time}
        </Label>
        {!!unread && (
          <Label
            accessibilityLabel={t.unread + ' ' + unread.toLocaleString(locale)}
            style={[
              styles.badge,
              s.bold,
              s.centered,
              s.caption,
              { backgroundColor: colors.primary, color: colors.onPrimary },
            ]}
          >
            {unread.toLocaleString(locale)}
          </Label>
        )}
      </View>
    </Pressable>
  );
}

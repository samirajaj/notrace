import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Avatar } from '../../components/Avatar';
import { Glyph, Label, s, useTheme } from '../../components/ui';
import { Thread } from '../../native/NativeArchive';
import { hiddenPreview } from './Categories';
import { dayLabel } from './dates';

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, gap: 12, minHeight: 72 },
  compact: { minHeight: 60 },
  content: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  line: { gap: 3 },
  name: { fontSize: 17, fontWeight: '600' },
  unread: { fontWeight: '700' },
  preview: { fontSize: 15 },
  side: { alignItems: 'flex-end', gap: 5 },
  badge: {
    minWidth: 22,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 18,
  },
});
export function ThreadRow({
  item,
  grouped,
  open,
}: {
  item: Thread;
  grouped?: boolean;
  open: (thread: Thread) => void;
}) {
  const { colors, locale, privateMode, t, compact, large } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const narrow = large || width / fontScale < 340;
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
  const preview = hidden
    ? t.hiddenPreview
    : sender + (item.preview || t.noContent);
  const accent = { color: colors.primary };
  const description = [
    name,
    name !== item.label && item.label,
    item.pinned ? t.pinned : '',
    item.excluded ? t.paused : '',
    preview,
    time,
    unread ? t.unread + ' ' + unread.toLocaleString(locale) : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={description}
      onPress={() => open(item)}
      style={({ pressed }) => [
        s.row,
        styles.row,
        compact && styles.compact,
        { backgroundColor: pressed ? colors.selected : colors.surface },
      ]}
    >
      <Avatar
        pkg={grouped && !item.alert && !hidden ? undefined : item.packageName}
        appIcon={item.appIcon}
        size={compact || grouped ? 40 : 48}
        name={!hidden && !item.alert ? name : null}
        image={
          hidden || item.alert
            ? null
            : item.isGroup
            ? item.largeIcon
            : item.portrait || item.largeIcon
        }
      />
      <View
        style={[s.fill, s.row, styles.content, { borderColor: colors.border }]}
      >
        <View style={[s.fill, styles.line]}>
          <View style={s.row}>
            <Label
              style={[s.fill, !large && styles.name, !!unread && styles.unread]}
              numberOfLines={narrow ? 2 : 1}
            >
              {name}
            </Label>
            {!!item.pinned && (
              <Glyph name="pin" size={16} color={colors.textSecondary} />
            )}
            {!!item.excluded && (
              <Glyph name="pause" size={16} color={colors.textSecondary} />
            )}
          </View>
          <Label
            muted={!unread}
            numberOfLines={narrow ? 2 : 1}
            style={!large && styles.preview}
          >
            {preview}
          </Label>
        </View>
        <View style={styles.side}>
          <Label muted style={[s.caption, !!unread && accent]}>
            {time}
          </Label>
          {!!unread && (
            <Label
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
      </View>
    </Pressable>
  );
}

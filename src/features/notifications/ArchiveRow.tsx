import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { Avatar } from '../../components/Avatar';
import { Card, Glyph, Label, s, useTheme } from '../../components/ui';
import { Entry } from '../../native/NativeArchive';
import { hiddenPreview } from './Categories';
import { Highlight } from './Highlight';
import { dayLabel } from './dates';
import { mediaCopy } from '../media/copy';

const styles = StyleSheet.create({
  group: { gap: 6 },
  day: {
    alignSelf: 'center',
    borderRadius: 15,
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  stamp: { alignSelf: 'flex-end', gap: 6 },
  dot: { height: 6, width: 6, borderRadius: 3 },
  chosen: { borderWidth: 1 },
  bubble: {
    maxWidth: '90%',
    flexShrink: 1,
    gap: 4,
    borderTopStartRadius: 3,
    paddingVertical: 8,
  },
  avatar: {
    height: 34,
    width: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { alignItems: 'flex-start' },
  text: { gap: 3 },
  dense: { paddingVertical: 6 },
});
export function ArchiveRow({
  item,
  query,
  target,
  selected,
  toggle,
  previous,
  bubble,
  showAuthor,
  unseen,
  firstUnread,
  open,
}: {
  item: Entry;
  query: string;
  target?: boolean;
  selected: boolean;
  toggle: (entry: Entry) => void;
  previous?: Entry;
  bubble?: boolean;
  showAuthor?: boolean;
  unseen?: boolean;
  firstUnread?: boolean;
  open: (entry: Entry) => void;
}) {
  const { t, locale, colors, compact, privateMode, rtl } = useTheme();
  const hidden = hiddenPreview(item.kind, privateMode);
  const media = !!item.hasMedia && !hidden && (
    <View accessible accessibilityLabel={mediaCopy(rtl).title}>
      <Glyph name="folder" size={16} />
    </View>
  );
  const day = dayLabel(item.posted, locale, t);
  const title = hidden
    ? item.label
    : item.ordinal < 0
    ? item.title
    : [...new Set([item.conversation, item.sender].filter(Boolean))].join(
        ' · ',
      ) || item.title;
  const body = hidden
    ? t.hiddenPreview
    : item.ordinal < 0
    ? item.body
    : item.messageBody;
  return (
    <View style={styles.group}>
      {(!previous || day !== dayLabel(previous.posted, locale, t)) && (
        <Label
          accessibilityRole="header"
          style={[
            s.caption,
            s.bold,
            styles.day,
            { color: colors.textSecondary, backgroundColor: colors.surface },
          ]}
        >
          {day}
        </Label>
      )}
      {firstUnread && (
        <Label
          style={[s.centered, s.bold, s.caption, { color: colors.primary }]}
        >
          {t.firstUnread}
        </Label>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        onLongPress={() => toggle(item)}
        onPress={() => open(item)}
        style={({ pressed }) => pressed && s.faded}
      >
        {selected && (
          <View accessible accessibilityLabel={t.selected}>
            <Glyph name="check" size={18} />
          </View>
        )}
        {bubble ? (
          <View style={[s.row, styles.row]}>
            {!hidden && showAuthor && item.sender && (
              <Avatar size={34} name={item.sender} image={item.portrait} />
            )}
            <Card
              style={[
                styles.bubble,
                compact && styles.dense,
                (selected || target) && [
                  styles.chosen,
                  {
                    borderColor: colors.primary,
                    backgroundColor: colors.selected,
                  },
                ],
              ]}
            >
              {(showAuthor || hidden) && (
                <Label
                  numberOfLines={1}
                  style={[s.bold, { color: colors.primary }]}
                >
                  <Highlight
                    text={hidden ? item.label : item.sender || item.label}
                    query={query}
                  />
                </Label>
              )}
              <Label>
                <Highlight
                  text={body || item.mime || t.noContent}
                  query={query}
                />
              </Label>
              <View style={[s.row, styles.stamp]}>
                {media}
                {unseen && (
                  <View
                    accessible
                    accessibilityLabel={t.unread}
                    style={[styles.dot, { backgroundColor: colors.primary }]}
                  />
                )}
                {!!item.favorite && (
                  <View accessible accessibilityLabel={t.favorites}>
                    <Glyph name="bookmark" size={15} />
                  </View>
                )}
                <Label muted style={s.caption}>
                  {new Date(item.posted).toLocaleTimeString(locale, {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Label>
              </View>
            </Card>
          </View>
        ) : (
          <Card style={[s.row, styles.row, compact && styles.dense]}>
            <Avatar
              pkg={item.packageName}
              appIcon={item.appIcon}
              name={!hidden ? item.sender : null}
              image={hidden ? null : item.portrait || item.largeIcon}
            />
            <View style={[s.fill, styles.text]}>
              <View style={s.row}>
                <Label numberOfLines={1} style={[s.bold, s.fill]}>
                  <Highlight text={title || item.label} query={query} />
                </Label>
                {media}
                {!!item.favorite && (
                  <View accessible accessibilityLabel={t.favorites}>
                    <Glyph name="bookmark" size={16} />
                  </View>
                )}
                <Label style={s.caption} muted>
                  {new Date(item.posted).toLocaleTimeString(locale, {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Label>
              </View>
              <Label muted numberOfLines={compact ? 1 : 2}>
                <Highlight text={body || t.noContent} query={query} />
              </Label>
            </View>
          </Card>
        )}
      </Pressable>
    </View>
  );
}

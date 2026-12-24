import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { Avatar } from '../../components/Avatar';
import { Card, Label, s, useTheme } from '../../components/ui';
import { Entry } from '../../native/NativeArchive';
import { hiddenPreview } from './Categories';
import { Highlight } from './Highlight';
import { dayLabel } from './dates';

const styles = StyleSheet.create({
  group: { gap: 8 },
  bubble: { maxWidth: '84%', minWidth: '55%', gap: 4, borderTopStartRadius: 2 },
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
  selected: boolean;
  toggle: (entry: Entry) => void;
  previous?: Entry;
  bubble?: boolean;
  showAuthor?: boolean;
  unseen?: boolean;
  firstUnread?: boolean;
  open: (entry: Entry) => void;
}) {
  const { t, locale, colors, compact, privateMode } = useTheme();
  const hidden = hiddenPreview(item.kind, privateMode);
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
          style={[s.caption, s.bold, { color: colors.primary }]}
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
          <Label style={[s.bold, { color: colors.primary }]}>
            ✓ {t.selected}
          </Label>
        )}
        {bubble ? (
          <View style={[s.row, styles.row]}>
            {!hidden && showAuthor && item.sender && (
              <Avatar size={34} name={item.sender} image={item.portrait} />
            )}
            <Card style={styles.bubble}>
              <View style={s.row}>
                {showAuthor || hidden ? (
                  <Label
                    numberOfLines={1}
                    style={[
                      s.fill,
                      s.caption,
                      s.bold,
                      { color: colors.primary },
                    ]}
                  >
                    <Highlight
                      text={hidden ? item.label : item.sender || item.label}
                      query={query}
                    />
                  </Label>
                ) : (
                  <View style={s.fill} />
                )}
                {unseen && (
                  <Label
                    accessibilityLabel={t.unread}
                    style={[s.caption, { color: colors.primary }]}
                  >
                    ●
                  </Label>
                )}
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
              <Label>
                <Highlight
                  text={body || item.mime || t.noContent}
                  query={query}
                />
              </Label>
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
              <Label muted numberOfLines={compact ? 1 : 2}>
                <Highlight text={body || t.noContent} query={query} />
              </Label>
              {!hidden && !compact && Boolean(title) && (
                <Label
                  numberOfLines={1}
                  style={[s.caption, s.bold, { color: colors.primary }]}
                >
                  {item.label}
                </Label>
              )}
            </View>
          </Card>
        )}
      </Pressable>
    </View>
  );
}

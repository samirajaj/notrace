import { Disclosure } from '../../components/Disclosure';
import { Avatar } from '../../components/Avatar';
import { FolderPicker } from './FolderPicker';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  ToastAndroid,
  View,
} from 'react-native';
import {
  Action,
  Busy,
  Card,
  Failure,
  Label,
  s,
  useResource,
  useTask,
  useTheme,
} from '../../components/ui';
import Native from '../../native/NativeArchive';
import { MediaRoute } from '../media/MediaRoute';
import { mediaCopy } from '../media/copy';

const styles = StyleSheet.create({
  picture: { width: '100%', height: 240 },
  tools: {
    justifyContent: 'space-between',
    gap: 0,
    paddingVertical: 0,
    paddingHorizontal: 4,
  },
});
export function DetailView({
  id,
  ordinal,
  onRead,
  onRemove,
  back,
  changed,
}: {
  id: number;
  ordinal: number;
  onRead?: (delta: number) => void;
  onRemove?: () => void;
  back: () => void;
  changed: () => void;
}) {
  const { t, locale, rtl } = useTheme();
  const media = React.useContext(MediaRoute);
  const task = useTask();
  const [organize, showFolders] = useState(false);
  const {
    value: n,
    error,
    refresh,
  } = useResource(useCallback(() => Native.detail(id, ordinal), [id, ordinal]));
  if (error) return <Failure retry={refresh} />;
  if (!n) return <Busy />;
  const message = n.messages[0];
  const text = [
    ...new Set(
      (message
        ? [n.conversation, message.sender, message.body]
        : [n.conversation, n.title, n.body, n.expanded, n.subtext, n.summary]
      ).filter(Boolean),
    ),
  ];
  const copy = text.join('\n');
  const preview = message
    ? [...new Set([n.title, n.body, n.expanded, n.subtext, n.summary])].filter(
        line => line && !text.includes(line),
      )
    : [];
  const time = (ms: number) => new Date(ms).toLocaleString(locale);
  const unread = Boolean(message?.unread ?? n.unread);
  const extra: Record<string, string | number> = JSON.parse(n.metadata || '{}');
  const fields = [
    'ticker',
    'bigTitle',
    'lines',
    'eventTime',
    'badge',
    'progress',
    'buttons',
    'timeout',
    'visibility',
    'priority',
  ] as const;
  const metadata = [
    [t.mediaType, message?.mime],
    [t.flags, String(n.flags)],
    ...fields.flatMap(key => {
      const value = extra[key];
      return value == null ||
        text.includes(String(value)) ||
        preview.includes(String(value))
        ? []
        : [[t[key], key === 'eventTime' ? time(Number(value)) : String(value)]];
    }),
    [t.posted, time(message?.sent ?? n.posted)],
    [t.captured, time(message?.captured ?? n.captured)],
    [t.updated, time(n.updated)],
    [t.channel, n.channel],
    [t.category, n.category],
    [t.group, n.groupKey],
    ['ID', String(n.notificationId)],
    [t.metadata, n.tag],
  ];
  return (
    <ScrollView contentContainerStyle={s.inset}>
      <Card>
        <View style={s.row}>
          <Avatar
            name={message?.sender}
            image={message?.portrait || (!n.isGroup ? n.largeIcon : null)}
            appIcon={n.appIcon}
            pkg={n.packageName}
          />
          <View style={s.fill}>
            <Label style={s.heading}>{n.label}</Label>
            <Label muted style={s.caption}>
              {n.packageName}
            </Label>
          </View>
        </View>
        {text.length === 0 && <Label muted>{t.noContent}</Label>}
        {text.map((line, i) => (
          <Label key={line} style={i === 0 ? s.bold : undefined}>
            {line}
          </Label>
        ))}
        {message && (
          <Label muted style={s.caption}>
            {time(message.sent)}
          </Label>
        )}
      </Card>
      <Card style={[s.row, s.wrap, styles.tools]}>
        <Action
          kind="icon"
          icon={unread ? 'read' : 'mail'}
          label={unread ? t.markRead : t.markUnread}
          onPress={() =>
            task(async () => {
              await Native.mark([{ id, ordinal }], unread);
              onRead?.(unread ? -1 : 1);
              refresh();
              changed();
            })
          }
        />

        {organize && (
          <FolderPicker
            items={[{ id, ordinal }]}
            folder={0}
            close={() => showFolders(false)}
            done={() => {
              showFolders(false);
              changed();
            }}
          />
        )}
        <Action
          kind="icon"
          icon="folder"
          label={t.moveTo}
          onPress={() => showFolders(true)}
        />
        {message && (
          <Action
            kind="icon"
            icon="bookmark"
            label={message.starred ? t.unsaveMessage : t.saveMessage}
            selected={!!message.starred}
            onPress={() =>
              task(async () => {
                await Native.saveMessage(id, ordinal, !message.starred);
                refresh();
                changed();
              })
            }
          />
        )}

        <Action
          kind="icon"
          icon="star"
          selected={Boolean(n.favorite)}
          label={n.favorite ? t.unfavorite : t.favorite}
          onPress={() =>
            task(async () => {
              await Native.star(id, !n.favorite);
              refresh();
              changed();
            })
          }
        />
        <Action
          kind="icon"
          icon="copy"
          label={t.copy}
          disabled={!copy}
          onPress={() =>
            task(async () => {
              await Native.copyText(copy);
              ToastAndroid.show(t.copied, ToastAndroid.SHORT);
            })
          }
        />
      </Card>
      <Label muted style={s.caption}>
        {message ? t.messageScope : t.disclaimer}
      </Label>
      {!!n.mediaCount && (
        <Action
          icon="folder"
          label={
            mediaCopy(rtl).title + ' · ' + n.mediaCount.toLocaleString(locale)
          }
          onPress={() => media({ parent: id })}
        />
      )}
      {(preview.length > 0 || n.picture) && (
        <Card>
          {message && <Label style={s.heading}>{t.latestPreview}</Label>}
          {preview.map(line => (
            <Label key={line}>{line}</Label>
          ))}
          {n.picture && (
            <Image
              source={{ uri: n.picture }}
              accessibilityLabel={t.picture}
              resizeMode="contain"
              style={styles.picture}
            />
          )}
        </Card>
      )}
      <Disclosure title={t.moreDetails} icon="info">
        {(
          [
            ['smallIcon', n.smallIcon],
            ['largeIcon', n.largeIcon],
          ] as const
        ).map(([field, key]) =>
          key && key !== message?.portrait ? (
            <View key={field} style={s.row}>
              <Avatar image={key} size={36} />
              <Label muted>{t[field]}</Label>
            </View>
          ) : null,
        )}
        {metadata.map(([key, value]) =>
          value ? (
            <View key={key}>
              <Label muted style={s.caption}>
                {key}
              </Label>
              <Label>{value}</Label>
            </View>
          ) : null,
        )}
      </Disclosure>
      <Action
        kind="icon"
        icon="trash"
        label={t.remove}
        onPress={() =>
          Alert.alert(t.remove, message ? t.removeChat : t.removeOne, [
            { text: t.cancel },
            {
              text: t.remove,
              onPress: () =>
                task(async () => {
                  await Native.remove(id);
                  onRemove?.();
                  changed();
                  back();
                }),
            },
          ])
        }
      />
    </ScrollView>
  );
}

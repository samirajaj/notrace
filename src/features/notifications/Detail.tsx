import React, { useCallback } from 'react';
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
  AppIcon,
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

const styles = StyleSheet.create({ picture: { width: '100%', height: 240 } });
export function DetailView({
  id,
  back,
  changed,
}: {
  id: number;
  back: () => void;
  changed: () => void;
}) {
  const { t, locale } = useTheme();
  const task = useTask();
  const {
    value: n,
    error,
    refresh,
  } = useResource(useCallback(() => Native.detail(id), [id]));
  if (error) return <Failure retry={refresh} />;
  if (!n) return <Busy />;
  const text = [
    ...new Set(
      [
        n.conversation,
        n.title,
        n.body,
        n.expanded,
        n.subtext,
        n.summary,
      ].filter(Boolean),
    ),
  ];
  const copy = [
    ...text,
    ...n.messages.map(m => [m.sender, m.body].filter(Boolean).join(' · ')),
  ].join('\n');
  const time = (ms: number) => new Date(ms).toLocaleString(locale);
  const metadata = [
    [t.posted, time(n.posted)],
    [t.captured, time(n.captured)],
    [t.updated, time(n.updated)],
    [t.channel, n.channel],
    [t.category, n.category],
    [t.group, n.groupKey],
    ['ID', String(n.notificationId)],
    [t.metadata, n.tag],
  ];
  return (
    <ScrollView contentContainerStyle={s.inset}>
      <Label muted>{t.disclaimer}</Label>
      <Card>
        <View style={s.row}>
          <AppIcon pkg={n.packageName} />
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
        {n.picture && (
          <Image
            source={{ uri: n.picture }}
            accessibilityLabel={t.picture}
            resizeMode="contain"
            style={styles.picture}
          />
        )}
      </Card>
      {n.messages.length > 0 && (
        <Card>
          <Label style={s.heading}>{t.messages}</Label>
          {n.messages.map((m, i) => (
            <View key={String(i)}>
              <Label style={s.bold}>{m.sender}</Label>
              <Label>{m.body}</Label>
              <Label muted style={s.caption}>
                {time(m.sent)}
              </Label>
            </View>
          ))}
        </Card>
      )}
      <Action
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
        label={t.copy}
        disabled={!copy}
        onPress={() =>
          task(async () => {
            await Native.copyText(copy);
            ToastAndroid.show(t.copied, ToastAndroid.SHORT);
          })
        }
      />
      <Card>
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
      </Card>
      <Action
        icon="trash"
        label={t.remove}
        onPress={() =>
          Alert.alert(t.remove, t.removeOne, [
            { text: t.cancel },
            {
              text: t.remove,
              onPress: () =>
                task(async () => {
                  await Native.remove(id);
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

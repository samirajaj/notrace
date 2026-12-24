import React, { useCallback } from 'react';
import { View, ScrollView } from 'react-native';
import Native from '../../native/NativeArchive';
import {
  Busy,
  Card,
  Failure,
  Label,
  s,
  useResource,
  useTheme,
} from '../../components/ui';

export function formatSize(bytes: number) {
  return bytes < 1048576
    ? Math.ceil(bytes / 1024) + ' KiB'
    : (bytes / 1048576).toFixed(1) + ' MiB';
}
export function Statistics({
  count,
  revision,
}: {
  count: number;
  revision?: number;
}) {
  const { t, locale } = useTheme();
  const { value, error, refresh } = useResource(
    useCallback(() => Native.stats(), []),
    revision,
  );
  if (error) return <Failure retry={refresh} />;
  if (!value) return <Busy />;
  const pair = (name: string, number: string | number, key = name) => (
    <View key={key} style={s.row}>
      <Label style={s.fill}>{name}</Label>
      <Label style={s.bold}>{number}</Label>
    </View>
  );
  return (
    <ScrollView contentContainerStyle={s.inset}>
      <Card>
        <Label muted>{t.total}</Label>
        <Label style={s.title}>{value.total.toLocaleString(locale)}</Label>
        {pair(t.monitoring, count)}
        {pair(t.storage, formatSize(value.bytes))}
      </Card>
      <Label style={s.heading}>{t.daily}</Label>
      <Card>
        {value.days.length ? (
          value.days.map(d =>
            pair(
              new Date(d.day + 'T12:00:00').toLocaleDateString(locale),
              d.total,
            ),
          )
        ) : (
          <Label muted>{t.empty}</Label>
        )}
      </Card>
      <Label style={s.heading}>{t.perApp}</Label>
      <Card>
        {value.apps.length ? (
          value.apps.map(a => pair(a.label, a.total, a.packageName))
        ) : (
          <Label muted>{t.empty}</Label>
        )}
      </Card>
    </ScrollView>
  );
}

import React from 'react';
import { View } from 'react-native';
import type { Detail } from '../../native/NativeArchive';
import { Disclosure } from '../../components/Disclosure';
import { Avatar } from '../../components/Avatar';
import { Label, s, useTheme } from '../../components/ui';

function parseMetadata(raw?: string | null): Record<string, string | number> {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    if (value && typeof value === 'object') return value;
  } catch {
    /* Older records can contain incomplete optional metadata. */
  }
  return {};
}
export function DetailMetadata({
  n,
  text,
  preview,
}: {
  n: Detail;
  text: (string | null | undefined)[];
  preview: (string | null | undefined)[];
}) {
  const { t, locale } = useTheme();
  const time = (ms: number) => new Date(ms).toLocaleString(locale);
  const message = n.messages[0];
  const extra = parseMetadata(n.metadata);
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
  );
}

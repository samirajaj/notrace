import React, { useCallback } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import Native from '../../native/NativeArchive';
import { Avatar } from '../../components/Avatar';
import {
  Busy,
  Glyph,
  Card,
  Failure,
  Label,
  s,
  useResource,
  useTheme,
} from '../../components/ui';

export function formatSize(bytes: number, locale = 'en') {
  const index = Math.max(
    0,
    Math.min(3, Math.floor(Math.log(Math.max(1, bytes)) / Math.log(1024))),
  );
  return (
    (bytes / 1024 ** index).toLocaleString(locale, {
      maximumFractionDigits: 1,
    }) +
    ' ' +
    ['B', 'KiB', 'MiB', 'GiB'][index]
  );
}
const styles = StyleSheet.create({
  tile: { flex: 1, minWidth: '42%', gap: 2, paddingVertical: 4 },
  tiles: { gap: 10, flexDirection: 'row', flexWrap: 'wrap' },
  track: { height: 6, borderRadius: 6, overflow: 'hidden' },
  chart: { alignItems: 'flex-end' },
  col: { alignItems: 'center', flex: 1, gap: 6 },
  bar: { width: '65%', borderTopLeftRadius: 6, borderTopRightRadius: 6 },
});
function Meter({ part, total }: { part: number; total: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
      <View
        style={[
          s.fill,
          {
            backgroundColor: colors.primary,
            width: `${(part / Math.max(1, total)) * 100}%`,
          },
        ]}
      />
    </View>
  );
}
export function Statistics({
  count,
  revision,
}: {
  count: number;
  revision: number;
}) {
  const { t, locale, colors } = useTheme();
  const { value, error, refresh } = useResource(
    useCallback(() => Native.stats(), []),
    revision,
  );
  if (error) return <Failure retry={refresh} />;
  if (!value) return <Busy />;
  const fmt = (n: number) => n.toLocaleString(locale);
  const size = (n: number) => formatSize(n, locale);
  const peak = Math.max(1, ...value.days.map(d => d.total));
  const metrics: [string, number][] = [
    [t.total, value.total],
    [t.messages, value.messages],
    [t.threads, value.threads],
    [t.unread, value.unread],
  ];
  const row = (title: string, text: string) => (
    <View style={s.row}>
      <Label style={s.fill} muted>
        {title}
      </Label>
      <Label style={s.bold}>{text}</Label>
    </View>
  );
  return (
    <ScrollView contentContainerStyle={s.inset}>
      <Card>
        <View style={s.row}>
          <Glyph name="stats" />
          <Label style={[s.heading, s.fill]}>{t.weekChart}</Label>
        </View>
        <View style={[s.row, s.wrap]}>
          <Label style={[s.title, { color: colors.primary }]}>
            {fmt(value.days.reduce((sum, d) => sum + d.total, 0))}
          </Label>
          <Label muted style={s.caption}>
            {t.events}
          </Label>
        </View>
        <View style={[s.row, styles.chart]}>
          {value.days.map(d => {
            const date = new Date(d.day + 'T12:00:00');
            return (
              <View
                style={styles.col}
                accessible
                accessibilityLabel={
                  date.toLocaleDateString(locale) + ' · ' + fmt(d.total)
                }
                key={d.day}
              >
                <Label style={s.caption} adjustsFontSizeToFit numberOfLines={1}>
                  {fmt(d.total)}
                </Label>
                <View
                  style={[
                    styles.bar,
                    {
                      height: Math.max(2, (88 * d.total) / peak),
                      backgroundColor: !d.total
                        ? colors.border
                        : d.total === peak
                        ? colors.primary
                        : colors.primary + '85',
                    },
                  ]}
                />
                <Label style={s.caption} muted>
                  {fmt(date.getDate())}
                </Label>
              </View>
            );
          })}
        </View>
      </Card>
      <Card>
        <View style={s.row}>
          <Glyph name="archive" />
          <Label style={[s.heading, s.fill]}>{t.onDevice}</Label>
        </View>
        <View style={styles.tiles}>
          {metrics.map(([label, n]) => (
            <View style={styles.tile} key={label}>
              <Label muted style={s.caption}>
                {label}
              </Label>
              <Label style={s.heading}>{fmt(n)}</Label>
            </View>
          ))}
        </View>
      </Card>
      <Card>
        <View style={s.row}>
          <Glyph name="storage" />
          <Label style={[s.heading, s.fill]}>{t.storage}</Label>
        </View>
        <Label style={s.title}>{size(value.bytes)}</Label>
        <Meter part={value.databaseBytes} total={value.bytes} />
        {row(t.database, size(value.databaseBytes))}
        {row(t.iconsSize + ' · ' + fmt(value.icons), size(value.iconBytes))}
        {row(
          t.imageSize + ' · ' + fmt(value.mediaCount),
          size(value.mediaBytes),
        )}
        {row(t.available, size(value.freeBytes))}
      </Card>
      <Card>
        <View style={s.row}>
          <Glyph name="apps" />
          <Label style={[s.heading, s.fill]}>{t.perApp}</Label>
        </View>
        {row(t.monitoring, fmt(count))}
        {!value.apps.length && <Label muted>{t.empty}</Label>}
        {value.apps.map(a => (
          <View key={a.packageName} style={s.row}>
            <Avatar pkg={a.packageName} appIcon={a.appIcon} size={38} />
            <View style={[s.fill, s.stack]}>
              {row(a.label, fmt(a.total))}
              <Meter part={a.total} total={value.apps[0]!.total} />
              {!!a.unread && (
                <Label muted style={s.caption}>
                  {t.unread} · {fmt(a.unread)}
                </Label>
              )}
            </View>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

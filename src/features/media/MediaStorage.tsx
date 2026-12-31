import React from 'react';
import { Alert, View } from 'react-native';
import { Action, Card, Label, s, useTheme } from '../../components/ui';
import Media, { MediaState } from '../../native/NativeMedia';
import type { Source } from '../../native/NativeArchive';
import { Choice, Toggle } from '../settings/Preference';
import { formatSize } from '../statistics/Statistics';
import { kindName, mediaCopy } from './copy';

export function MediaStorage({
  state,
  sources,
  requests,
  backup,
}: {
  state: MediaState;
  sources: Source[];
  requests: (action: () => Promise<unknown>) => void;
  backup: () => void;
}) {
  const { t, rtl, locale } = useTheme();
  const copy = mediaCopy(rtl);
  const limits = (
    key: 'perFile' | 'capacity' | 'days' | 'protect',
    value: number,
  ) => {
    const next = { ...state, [key]: value };
    const save = () =>
      requests(() =>
        Media.limits(next.perFile, next.capacity, next.days, !!next.protect),
      );
    if (next.days && (key === 'days' || (key === 'protect' && !value)))
      Alert.alert(copy.days, t.confirmRetention, [
        { text: t.cancel, style: 'cancel' },
        { text: t.apply, onPress: save },
      ]);
    else save();
  };
  const size = (n: number) => formatSize(n * 1024 * 1024, locale);
  const sizes = (values: number[]) =>
    Object.fromEntries(values.map(n => [n, size(n)]));
  return (
    <>
      {' '}
      <Card>
        <Label style={s.heading}>
          {t.storage} · {formatSize(state.used, locale)} /{' '}
          {size(state.capacity)}
        </Label>
        <Label muted>{copy.storage}</Label>
        <Choice
          icon="storage"
          title={copy.cap}
          options={sizes([256, 1024, 4096])}
          value={String(state.capacity)}
          change={v => limits('capacity', Number(v))}
        />
        <Choice
          icon="storage"
          title={copy.perFile}
          options={sizes([16, 64, 256])}
          value={String(state.perFile)}
          change={v => limits('perFile', Number(v))}
        />
        <Choice
          icon="calendar"
          title={copy.days}
          options={Object.fromEntries(
            [0, 7, 30, 90].map(n => [
              n,
              n ? n.toLocaleString(locale) + ' ' + t.days : t.forever,
            ]),
          )}
          value={String(state.days)}
          change={v => limits('days', Number(v))}
        />
        <Toggle
          label={copy.protect}
          checked={!!state.protect}
          change={v => limits('protect', Number(v))}
        />
        <Action
          icon="archive"
          disabled={!state.used}
          label={copy.backup}
          onPress={backup}
        />
      </Card>
      {state.usage.length > 0 && (
        <Card>
          <Label style={s.heading}>{copy.usage}</Label>
          {state.usage.map(row => (
            <View key={row.pkg + ':' + row.kind} style={s.row}>
              <Label style={s.fill}>
                {sources.find(a => a.packageName === row.pkg)?.label ||
                  copy.manual}{' '}
                · {kindName(copy, row.kind)} ({row.total.toLocaleString(locale)}
                )
              </Label>
              <Label muted>{formatSize(row.bytes, locale)}</Label>
            </View>
          ))}
        </Card>
      )}
    </>
  );
}

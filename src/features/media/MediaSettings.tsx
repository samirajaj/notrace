import React, { useState } from 'react';
import {
  Alert,
  PermissionsAndroid,
  Platform,
  ScrollView,
  View,
} from 'react-native';
import type { Source } from '../../native/NativeArchive';
import Media, { MediaState } from '../../native/NativeMedia';
import { Action, Card, Label, s, useTask, useTheme } from '../../components/ui';
import { Choice, Toggle } from '../settings/Preference';
import { formatSize } from '../statistics/Statistics';
import { kindName, mediaCopy } from './copy';

export function permissionsFor(
  types: string[],
  sdk: number,
): Array<Parameters<typeof PermissionsAndroid.request>[0]> {
  const p = PermissionsAndroid.PERMISSIONS;
  if (sdk < 29) return [];
  const image = types.some(k => ['photo', 'gif', 'sticker'].includes(k));
  const video = types.includes('video');
  const audio = types.some(k => ['voice', 'audio'].includes(k));
  if (!image && !video && !audio) return [];
  if (sdk < 33) return [p.READ_EXTERNAL_STORAGE];
  return [
    ...(image ? [p.READ_MEDIA_IMAGES] : []),
    ...(video ? [p.READ_MEDIA_VIDEO] : []),
    ...(audio ? [p.READ_MEDIA_AUDIO] : []),
    ...(sdk >= 34 && (image || video)
      ? [p.READ_MEDIA_VISUAL_USER_SELECTED]
      : []),
  ];
}

export function MediaSettings({
  state,
  sources,
  granted,
  refresh,
  backup,
}: {
  state: MediaState;
  sources: Source[];
  granted: boolean;
  refresh: () => void;
  backup: () => void;
}) {
  const { t, rtl, locale } = useTheme();
  const copy = mediaCopy(rtl);
  const task = useTask();
  const apps = sources.filter(a => a.enabled);
  const [selected, select] = useState('');
  const pkg =
    apps.find(a => a.packageName === selected)?.packageName ||
    apps[0]?.packageName ||
    '';
  const chosen = state.rules.filter(r => r.pkg === pkg).map(r => r.kind);
  const permissions = permissionsFor(chosen, Number(Platform.Version));
  const partial =
    (permissions.includes(PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES) &&
      !state.access.includes('photo')) ||
    (permissions.includes(PermissionsAndroid.PERMISSIONS.READ_MEDIA_VIDEO) &&
      !state.access.includes('video'));
  const requests = (action: () => Promise<unknown>) =>
    task(async () => {
      await action();
      refresh();
    });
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
    <ScrollView contentContainerStyle={s.inset}>
      <Card>
        <Label style={s.heading}>{copy.auto}</Label>
        <Label muted>{copy.hint}</Label>
        {(!granted || !pkg) && <Label>{copy.choose}</Label>}
        {pkg !== '' && (
          <>
            <Choice
              icon="apps"
              title={t.appFilter}
              value={pkg}
              options={Object.fromEntries(
                apps.map(a => [a.packageName, a.label]),
              )}
              change={select}
            />
            <Label muted selectable style={s.caption}>
              {pkg}
            </Label>
            <Label style={s.bold}>
              {copy.ready} · {chosen.length.toLocaleString(locale)}
            </Label>
            {Object.entries(copy.kinds).map(([kind, label]) => (
              <Toggle
                key={kind}
                label={label}
                checked={chosen.includes(kind)}
                change={on => {
                  if (on && !granted) return Alert.alert(copy.choose);
                  requests(() => Media.rule(pkg, kind, on));
                }}
              />
            ))}
            <Label style={s.bold}>{copy.access}</Label>
            <Label muted>{copy.request}</Label>
            {permissions.length > 0 && (
              <>
                <Label>
                  {state.access
                    .filter(k => k !== 'partial' || partial)
                    .map(k =>
                      k === 'partial' ? copy.limited : kindName(copy, k),
                    )
                    .join(' · ') || copy.denied}
                </Label>
                <Action
                  icon="lock"
                  label={copy.grant}
                  disabled={!granted}
                  onPress={() =>
                    requests(() =>
                      PermissionsAndroid.requestMultiple(permissions),
                    )
                  }
                />
              </>
            )}
            <Label muted>{copy.folderHint}</Label>
            <Label selectable style={s.caption}>
              Android/media/{pkg}/
            </Label>
            {state.folders
              .filter(f => f.pkg === pkg)
              .map(f => (
                <View key={f.tree}>
                  <Label>
                    {decodeURIComponent(f.tree.split('/').pop() || '')
                      .split(pkg + '/')
                      .pop()}
                  </Label>
                  {!f.available && <Label muted>{copy.denied}</Label>}
                  <Action
                    icon="unfile"
                    label={copy.forget}
                    onPress={() => requests(() => Media.forget(f.tree))}
                  />
                </View>
              ))}
            <Action
              icon="folder"
              disabled={!granted || !chosen.length}
              label={copy.folder}
              onPress={() => requests(() => Media.folder(pkg))}
            />
          </>
        )}
      </Card>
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
    </ScrollView>
  );
}

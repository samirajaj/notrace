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
import { MediaStorage } from './MediaStorage';
import { useSavingControls } from '../permissions/SavingProvider';
import { savingCopy } from '../permissions/copy';
import { kindName, mediaCopy } from './copy';

import { permissionsFor } from './mediaAccess';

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
  backup?: () => void;
}) {
  const { t, rtl, locale } = useTheme();
  const copy = mediaCopy(rtl);
  const task = useTask();
  const saving = useSavingControls();
  const consent = savingCopy(rtl);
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
  return (
    <ScrollView contentContainerStyle={s.inset}>
      <Card>
        <Label style={s.heading}>{copy.auto}</Label>
        {(!granted || !pkg) && (
          <>
            <Label>
              {granted ? consent.choose : pkg ? consent.offHint : copy.choose}
            </Label>
            {saving &&
              (granted ? (
                <Action
                  icon="apps"
                  kind="solid"
                  label={t.choose}
                  onPress={saving.choose}
                />
              ) : (
                <Action
                  icon="bell"
                  kind="solid"
                  label={consent.setup}
                  onPress={saving.open}
                />
              ))}
          </>
        )}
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
            <Label muted>{copy.hint}</Label>
            <Label style={s.bold}>
              {copy.ready} · {chosen.length.toLocaleString(locale)}
            </Label>
            {Object.entries(copy.kinds).map(([kind, label]) => (
              <Toggle
                key={kind}
                label={label}
                checked={chosen.includes(kind)}
                change={on => {
                  if (on && !granted)
                    return saving
                      ? saving.open()
                      : Alert.alert(consent.offHint);
                  requests(() => Media.rule(pkg, kind, on));
                }}
              />
            ))}
            {(chosen.length > 0 || state.folders.some(f => f.pkg === pkg)) && (
              <>
                <Label style={s.bold}>{copy.access}</Label>
                {permissions.length > 0 && (
                  <>
                    <Label muted>{copy.request}</Label>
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
          </>
        )}
      </Card>
      {backup && <MediaStorage {...{ state, sources, requests, backup }} />}
    </ScrollView>
  );
}

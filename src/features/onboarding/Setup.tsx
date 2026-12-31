import React, { useCallback, useEffect, useState } from 'react';
import { View, BackHandler, ScrollView, StyleSheet } from 'react-native';
import type { Session } from '../../app/useArchiveSession';
import {
  Action,
  Busy,
  Card,
  Failure,
  Label,
  s,
  useTask,
  useTheme,
  useResource,
} from '../../components/ui';
import Native from '../../native/NativeArchive';
import Media, { MediaState } from '../../native/NativeMedia';
import { Apps } from '../applications/Apps';
import { SavingProvider } from '../permissions/SavingProvider';
import { Access } from '../permissions/Access';
import { savingCopy } from '../permissions/copy';
import { mediaAccess } from '../media/mediaAccess';
import { MediaSettings } from '../media/MediaSettings';
import { mediaCopy, kindName } from '../media/copy';
import { Onboarding } from './Onboarding';

const styles = StyleSheet.create({
  header: { paddingHorizontal: 8, minHeight: 64 },
  footer: { paddingVertical: 8, paddingHorizontal: 16 },
});
function Review({
  count,
  restricted,
  media,
  edit,
}: {
  count: number;
  restricted?: boolean;
  media: MediaState;
  edit: () => void;
}) {
  const { t, rtl, locale } = useTheme();
  const copy = savingCopy(rtl);
  const files = mediaCopy(rtl);
  const access = mediaAccess(media);
  return (
    <ScrollView contentContainerStyle={s.inset}>
      <Card>
        <Access placement="settings" />
        <Label>
          {copy.selected} · {count.toLocaleString(locale)}
        </Label>
        <Label muted>{restricted ? copy.limitedHint : t.readyBackground}</Label>
      </Card>
      <Card>
        <Label style={s.heading}>{files.auto}</Label>
        <Label>
          {media.rules.length
            ? [...new Set(media.rules.map(rule => rule.kind))]
                .map(kind => kindName(files, kind))
                .join(' · ')
            : files.disabled}
        </Label>
        {access.partial && <Label muted>{files.limited}</Label>}
        {access.missing && <Label>{t.missingMedia}</Label>}
        <Action icon="folder" label={files.settings} onPress={edit} />
      </Card>
    </ScrollView>
  );
}

export function Setup({
  config,
  status,
  active,
  readStatus,
  refresh,
  resume,
}: Session) {
  const { t, rtl, colors, locale } = useTheme();
  const task = useTask();
  const [step, go] = useState(1);
  const count = config.sources.filter(a => a.enabled).length;
  const choose = () => go(2);
  const finish = () =>
    task(async () => {
      await Native.preference('onboarded', 'yes');
      refresh();
    });
  const later = savingCopy(rtl).later;
  const showMedia = step >= 3;
  const media = useResource(
    useCallback(
      () => (showMedia ? Media.state() : Promise.resolve(undefined)),
      [showMedia],
    ),
    resume,
  );
  useEffect(() => {
    if (step === 1) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      go(step - 1);
      return true;
    });
    return () => listener.remove();
  }, [step]);
  const header =
    step === 2
      ? t.choose
      : step === 3
      ? t.media + ' · ' + t.optional
      : t.reviewSetup;
  return (
    <SavingProvider
      active={active}
      status={status}
      count={count}
      check={readStatus}
      choose={choose}
    >
      {step === 1 ? (
        <Onboarding
          status={status}
          finish={select => (select ? choose() : finish())}
          language={() =>
            task(async () => {
              await Native.preference('language', rtl ? 'en' : 'ar');
              refresh();
            })
          }
        />
      ) : (
        <>
          <View
            style={[s.row, styles.header, { backgroundColor: colors.surface }]}
          >
            <Action
              kind="icon"
              icon="back"
              label={t.back}
              onPress={() => go(step - 1)}
            />
            <View style={s.fill}>
              <Label muted style={s.caption}>
                {t.setupProgress} {step.toLocaleString(locale)} /{' '}
                {Number(4).toLocaleString(locale)}
              </Label>
              <Label accessibilityRole="header" style={s.heading}>
                {header}
              </Label>
            </View>
          </View>
          <View style={s.fill}>
            {step === 2 ? (
              <Apps sources={config.sources} refresh={refresh} />
            ) : media.error ? (
              <Failure retry={media.refresh} />
            ) : !media.value ? (
              <Busy />
            ) : step === 3 ? (
              <MediaSettings
                state={media.value}
                sources={config.sources}
                granted={status.granted}
                refresh={media.refresh}
              />
            ) : (
              <Review
                count={count}
                media={media.value}
                restricted={status.backgroundRestricted}
                edit={() => go(3)}
              />
            )}
          </View>
          <View style={[styles.footer, { backgroundColor: colors.surface }]}>
            <Action
              kind="solid"
              label={
                step === 4
                  ? t.finishSetup
                  : step === 2 && !count
                  ? later
                  : step === 3
                  ? t.reviewSetup
                  : t.nextStep
              }
              onPress={() => {
                if (step === 4 || (step === 2 && !count)) finish();
                else {
                  if (step === 3) {
                    readStatus();
                    media.refresh();
                  }
                  go(step + 1);
                }
              }}
            />
          </View>
        </>
      )}
    </SavingProvider>
  );
}

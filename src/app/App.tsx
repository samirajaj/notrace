import React, { useEffect, useState, useCallback, useReducer } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  AppState,
  View,
  BackHandler,
  StatusBar,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import { Avatar } from '../components/Avatar';
import { hiddenPreview } from '../features/notifications/Categories';
import { ThreadActions } from '../features/notifications/ThreadActions';
import { Threads } from '../features/notifications/Threads';
import Native, { Entry, Status, Thread } from '../native/NativeArchive';
import {
  Action,
  Busy,
  Failure,
  Glyph,
  Label,
  s,
  Theme,
  useResource,
  useTask,
} from '../components/ui';
import { appearance } from '../theme/theme';
import { Onboarding } from '../features/onboarding/Onboarding';
import { Apps } from '../features/applications/Apps';
import { Archive } from '../features/notifications/Archive';
import { DetailView } from '../features/notifications/Detail';
import { Statistics } from '../features/statistics/Statistics';
import { Settings } from '../features/settings/Settings';

import { Navigation, Tab } from './Navigation';

const styles = StyleSheet.create({
  hidden: { display: 'none' },
  header: { paddingHorizontal: 16, paddingTop: 6, minHeight: 54 },
});

function Root() {
  const os = useColorScheme();
  const {
    value: config,
    error,
    refresh,
  } = useResource(useCallback(() => Native.config(), []));
  const [status, setStatus] = useState<Status>();
  const [failed, fail] = useState(false);
  const [tab, navigate] = useState<Tab>('inbox');
  const [entry, open] = useState<Entry>();
  const id = entry?.id;
  const [thread, selectThread] = useState<Thread>();
  const [revision, changed] = useReducer((n: number) => n + 1, 0);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const theme = appearance(
    config?.theme ?? 'system',
    config?.language ?? 'en',
    os,
    config?.density,
    config?.textSize,
    config?.categories,
    config?.privateMode,
  );
  const { colors, t, rtl, dark } = theme;
  const task = useTask();
  const secondary = tab === 'apps' || tab === 'home';
  const goBack = () => navigate(tab === 'apps' ? 'settings' : 'inbox');
  const choose = () => navigate('apps');
  const back = () => open(undefined);
  const closeThread = () => {
    selectThread(undefined);
    changed();
  };
  const readStatus = useCallback(
    () =>
      Native.status()
        .then(v => {
          setStatus(v);
          fail(false);
        })
        .catch(() => fail(true)),
    [],
  );
  useEffect(() => {
    readStatus();
    const sub = AppState.addEventListener('change', next => {
      setActive(next === 'active');
      if (next === 'active') {
        readStatus();
        refresh();
        changed();
      }
    });
    return () => sub.remove();
  }, [readStatus, refresh]);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(readStatus, 5000);
    return () => clearInterval(timer);
  }, [active, readStatus]);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (id !== undefined) {
        back();
        return true;
      }
      if (thread) {
        closeThread();
        return true;
      }
      if (tab !== 'inbox') {
        navigate(tab === 'apps' ? 'settings' : 'inbox');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [id, tab, thread]);
  function show() {
    if (error || failed)
      return (
        <Failure
          retry={() => {
            refresh();
            readStatus();
          }}
        />
      );
    if (!config || !status) return <Busy />;
    if (!config.onboarded)
      return (
        <Onboarding
          status={status}
          language={() =>
            task(async () => {
              await Native.preference('language', rtl ? 'en' : 'ar');
              refresh();
            })
          }
          finish={() =>
            task(async () => {
              await Native.preference('onboarded', 'yes');
              refresh();
              choose();
            })
          }
        />
      );
    return (
      <>
        <View style={[s.row, styles.header]}>
          {(entry || thread || secondary) && (
            <Action
              label={t.back}
              kind="icon"
              icon="back"
              onPress={entry ? back : thread ? closeThread : goBack}
            />
          )}
          {tab === 'inbox' && !thread && !entry && (
            <Glyph name="bell" size={25} />
          )}
          {thread && !entry && (
            <Avatar
              size={38}
              pkg={thread.packageName}
              appIcon={thread.appIcon}
              name={
                !thread.alert && !hiddenPreview(thread.kind, theme.privateMode)
                  ? thread.name
                  : null
              }
              image={
                hiddenPreview(thread.kind, theme.privateMode) || thread.alert
                  ? null
                  : thread.isGroup
                  ? thread.largeIcon
                  : thread.portrait || thread.largeIcon
              }
            />
          )}
          <View style={s.fill}>
            <Label
              accessibilityRole="header"
              style={thread ? s.heading : s.title}
              numberOfLines={1}
            >
              {entry
                ? t.detail
                : thread
                ? hiddenPreview(thread.kind, theme.privateMode)
                  ? thread.label
                  : thread.name
                : tab === 'home'
                ? t.archive
                : t[tab]}
            </Label>
            {thread && !entry && (
              <Label muted style={s.caption} numberOfLines={2}>
                {thread.label} · {thread.alert ? t.alerts : t.messages} (
                {thread.total.toLocaleString(theme.locale)})
              </Label>
            )}
          </View>
          {!entry && !thread && tab === 'inbox' && (
            <Action
              label={t.monitoring}
              icon="apps"
              kind="icon"
              onPress={choose}
            />
          )}
          {!entry && !thread && tab === 'inbox' && (
            <Action
              label={t.archive}
              icon="archive"
              kind="icon"
              onPress={() => navigate('home')}
            />
          )}
          {thread && !entry && (
            <ThreadActions
              thread={thread}
              update={item => {
                selectThread(item);
                changed();
              }}
            />
          )}
        </View>
        {tab === 'inbox' && (
          <View style={[s.fill, thread && styles.hidden]}>
            <Threads
              status={status}
              choose={choose}
              sources={config.sources}
              open={selectThread}
              revision={revision + status.revision}
            />
          </View>
        )}
        {(tab === 'home' ||
          tab === 'find' ||
          tab === 'saved' ||
          (tab === 'inbox' && thread)) && (
          <View style={[s.fill, entry && styles.hidden]}>
            <Archive
              key={tab}
              thread={thread}
              mode={tab === 'inbox' ? 'chats' : tab}
              autoRead={!!config.autoRead && active && !entry}
              threadChanged={selectThread}
              status={status}
              sources={config.sources}
              revision={revision}
              open={open}
              choose={choose}
            />
          </View>
        )}
        {entry && (
          <DetailView
            id={entry.id}
            ordinal={entry.ordinal}
            onRemove={thread ? () => selectThread(undefined) : undefined}
            onRead={delta => {
              if (thread)
                selectThread({
                  ...thread,
                  unread: Math.max(0, (thread.unread || 0) + delta),
                });
            }}
            back={back}
            changed={changed}
          />
        )}
        {tab === 'apps' && <Apps sources={config.sources} refresh={refresh} />}
        {tab === 'stats' && (
          <Statistics
            revision={status.revision + revision}
            count={config.sources.filter(a => a.enabled).length}
          />
        )}
        {tab === 'settings' && (
          <Settings
            activity={() => navigate('stats')}
            config={config}
            status={status}
            choose={choose}
            refresh={refresh}
          />
        )}
        {!secondary && !thread && id === undefined && (
          <Navigation current={tab} change={navigate} />
        )}
      </>
    );
  }
  return (
    <Theme.Provider value={theme}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <SafeAreaView
        style={[
          s.fill,
          {
            backgroundColor: colors.background,
          },
          rtl ? s.rtl : s.ltr,
        ]}
      >
        {config?.appLock && !active ? null : show()}
      </SafeAreaView>
    </Theme.Provider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}

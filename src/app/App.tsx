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
import { SavingProvider } from '../features/permissions/SavingProvider';
import { Header } from './Header';

import { Threads } from '../features/notifications/Threads';
import Native, { Entry, Status, Thread } from '../native/NativeArchive';
import {
  Busy,
  Failure,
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
import { MediaRoute, Scope } from '../features/media/MediaRoute';
import { Gallery } from '../features/media/Gallery';

import { Navigation, Tab, Primary } from './Navigation';

const styles = StyleSheet.create({
  hidden: { display: 'none' },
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
  const [media, showMedia] = useState<Scope>();
  const [handled, acknowledge] = useState(0);
  const incoming =
    status?.incoming && status.incoming !== handled ? status.incoming : 0;
  const [entry, open] = useState<Entry>();
  const id = entry?.id;
  const [match, focus] = useState<{ item: Entry; query: string }>();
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
  const { colors, rtl, dark } = theme;
  const task = useTask();
  const [origin, remember] = useState<Primary>('inbox');
  const secondary =
    tab === 'apps' || tab === 'home' || tab === 'settings' || tab === 'find';
  const goBack = useCallback(
    () => navigate(tab === 'apps' ? 'settings' : origin),
    [tab, origin],
  );
  const choose = () => navigate('apps');
  const settings = () => {
    if (!secondary) remember(tab);
    navigate('settings');
  };
  const save = (key: string, value: string) =>
    task(async () => {
      await Native.preference(key, value);
      refresh();
    });
  const back = () => open(undefined);
  const closeThread = useCallback(() => {
    selectThread(undefined);
    focus(undefined);
    if (tab === 'inbox') changed();
  }, [tab]);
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
      if (media || incoming) return false;
      if (id !== undefined) {
        back();
        return true;
      }
      if (thread) {
        closeThread();
        return true;
      }
      if (tab !== 'inbox') {
        if (secondary) goBack();
        else navigate('inbox');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [id, tab, thread, secondary, goBack, closeThread, media, incoming]);
  const finish = (selectApps: boolean) =>
    task(async () => {
      await Native.preference('onboarded', 'yes');
      refresh();
      if (selectApps) choose();
    });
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
          finish={finish}
        />
      );
    if (media || incoming)
      return (
        <Gallery
          scope={media || {}}
          sources={config.sources}
          granted={status.granted}
          revision={revision + status.revision}
          incoming={incoming}
          acknowledge={() => {
            acknowledge(incoming);
            readStatus();
            showMedia({});
          }}
          close={() => {
            showMedia(undefined);
            changed();
          }}
        />
      );
    return (
      <MediaRoute.Provider value={showMedia}>
        {(!thread || entry) && (
          <Header
            page={tab}
            detail={!!entry}
            settings={settings}
            back={entry ? back : secondary ? goBack : undefined}
            togglePrivacy={() =>
              save('private', config.privateMode ? 'no' : 'yes')
            }
          />
        )}
        {tab === 'inbox' && (
          <View style={[s.fill, thread && styles.hidden]}>
            <Threads
              choose={choose}
              grouped={!!config.byApp}
              order={v => save('inboxOrder', v ? 'app' : 'recent')}
              search={() => {
                remember('inbox');
                navigate('find');
              }}
              archive={() => {
                remember('inbox');
                navigate('home');
              }}
              sources={config.sources}
              open={selectThread}
              revision={revision + status.revision}
            />
          </View>
        )}
        {(tab === 'home' || tab === 'find' || tab === 'saved') && (
          <View style={[s.fill, (entry || thread) && styles.hidden]}>
            <Archive
              key={tab}
              mode={tab}
              status={status}
              sources={config.sources}
              revision={revision}
              open={open}
              choose={choose}
              context={(item, query, chat) => {
                focus({ item, query });
                selectThread(chat);
              }}
            />
          </View>
        )}
        {thread && (
          <View style={[s.fill, entry && styles.hidden]}>
            <Archive
              mode="chats"
              thread={thread}
              target={match}
              close={closeThread}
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
            onRemove={thread ? closeThread : undefined}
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
          <View style={s.fill}>
            <Statistics
              revision={status.revision + revision}
              count={config.sources.filter(a => a.enabled).length}
            />
          </View>
        )}
        {tab === 'settings' && (
          <Settings config={config} choose={choose} refresh={refresh} />
        )}
        {!secondary && !thread && id === undefined && (
          <Navigation current={tab} change={navigate} />
        )}
      </MediaRoute.Provider>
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
        {config?.appLock && !active ? null : config && status ? (
          <SavingProvider
            active={active}
            status={status}
            count={config.sources.filter(app => app.enabled).length}
            check={readStatus}
            choose={config.onboarded ? choose : () => finish(true)}
          >
            {show()}
          </SavingProvider>
        ) : (
          show()
        )}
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

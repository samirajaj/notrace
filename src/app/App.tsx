import React, { useEffect, useState, useCallback, useReducer } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  AppState,
  View,
  Pressable,
  BackHandler,
  StatusBar,
  StyleSheet,
  useColorScheme,
} from 'react-native';
import Native, { Entry, Status } from '../native/NativeArchive';
import {
  Action,
  Busy,
  Failure,
  Glyph,
  Label,
  s,
  Theme,
  useTheme,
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

const tabs = ['archive', 'apps', 'stats', 'settings'] as const;
type Tab = (typeof tabs)[number];
const styles = StyleSheet.create({
  nav: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tab: { gap: 4, paddingVertical: 6 },
  hidden: { display: 'none' },
  header: { paddingHorizontal: 16, paddingTop: 12, minHeight: 48 },
});
function Navigation({
  current,
  change,
}: {
  current: Tab;
  change: (tab: Tab) => void;
}) {
  const { t, colors } = useTheme();
  return (
    <View
      style={[
        s.row,
        styles.nav,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {tabs.map(tab => {
        const selected = current === tab;
        const color = selected ? colors.selectedText : colors.textSecondary;
        return (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityLabel={t[tab]}
            accessibilityState={{ selected }}
            onPress={() => change(tab)}
            style={[
              s.fill,
              s.control,
              styles.tab,
              selected && { backgroundColor: colors.selected },
            ]}
          >
            <Glyph name={tab === 'archive' ? 'bell' : tab} color={color} />
            <Label style={[s.caption, s.bold, s.centered, { color }]}>
              {t[tab]}
            </Label>
          </Pressable>
        );
      })}
    </View>
  );
}

function Root() {
  const os = useColorScheme();
  const {
    value: config,
    error,
    refresh,
  } = useResource(useCallback(() => Native.config(), []));
  const [status, setStatus] = useState<Status>();
  const [failed, fail] = useState(false);
  const [tab, navigate] = useState<Tab>('archive');
  const [entry, open] = useState<Entry>();
  const id = entry?.id;
  const [revision, changed] = useReducer((n: number) => n + 1, 0);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const theme = appearance(
    config?.theme ?? 'system',
    config?.language ?? 'en',
    os,
  );
  const { colors, t, rtl, dark } = theme;
  const task = useTask();
  const choose = () => navigate('apps');
  const back = () => open(undefined);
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
      if (tab !== 'archive') {
        navigate('archive');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [id, tab]);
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
          {id !== undefined ? (
            <Action label={t.back} kind="icon" icon="back" onPress={back} />
          ) : (
            <Glyph name={tab === 'archive' ? 'bell' : tab} size={26} />
          )}
          <Label accessibilityRole="header" style={[s.title, s.fill]}>
            {id !== undefined
              ? t.detail
              : tab === 'archive'
              ? 'Notrace'
              : t[tab]}
          </Label>
        </View>
        {tab === 'archive' && (
          <View style={[s.fill, id !== undefined && styles.hidden]}>
            <Archive
              status={status}
              sources={config.sources}
              revision={revision + status.revision}
              open={open}
              choose={choose}
            />
          </View>
        )}
        {entry && (
          <DetailView
            id={entry.id}
            ordinal={entry.ordinal}
            back={back}
            changed={changed}
          />
        )}
        {tab === 'apps' && <Apps sources={config.sources} refresh={refresh} />}
        {tab === 'stats' && (
          <Statistics count={config.sources.filter(a => a.enabled).length} />
        )}
        {tab === 'settings' && (
          <Settings
            config={config}
            status={status}
            choose={choose}
            refresh={refresh}
          />
        )}
        {id === undefined && <Navigation current={tab} change={navigate} />}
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
        {show()}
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

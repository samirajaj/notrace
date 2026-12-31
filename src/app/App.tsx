import React, { useMemo } from 'react';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar, useColorScheme } from 'react-native';
import { Busy, Failure, s, Theme } from '../components/ui';
import { appearance } from '../theme/theme';
import { Setup } from '../features/onboarding/Setup';
import { Main } from './Main';
import { useArchiveSession } from './useArchiveSession';

function Root() {
  const os = useColorScheme();
  const { config, status, error, failed, active, readStatus, refresh, resume } =
    useArchiveSession();
  const theme = useMemo(
    () =>
      appearance(
        config?.theme ?? 'system',
        config?.language ?? 'en',
        os,
        config?.density,
        config?.textSize,
        config?.categories,
        config?.privateMode,
      ),
    [config, os],
  );
  const { colors, rtl, dark } = theme;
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
    if (config.appLock && !active) return null;
    const session = { config, status, active, readStatus, refresh, resume };
    return config.onboarded ? <Main {...session} /> : <Setup {...session} />;
  }
  return (
    <Theme.Provider value={theme}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <SafeAreaView
        style={[
          s.fill,
          { backgroundColor: colors.background },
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

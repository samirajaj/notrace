import React, { useCallback, useEffect, useState, useReducer } from 'react';
import { View, BackHandler, StyleSheet } from 'react-native';
import { s, useTask } from '../components/ui';
import Native, { Entry, Thread } from '../native/NativeArchive';
import type { Session } from './useArchiveSession';
import { useArchiveFilters } from '../features/notifications/useArchiveFilters';
import { useGalleryView } from '../features/media/useGalleryView';
import { SavingProvider } from '../features/permissions/SavingProvider';
import { Header } from './Header';

import { Threads, useInboxView } from '../features/notifications/Threads';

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

export function Main({
  config,
  status,
  active,
  readStatus,
  refresh,
  resume,
}: Session) {
  const inbox = useInboxView();
  const savedFilters = useArchiveFilters();
  const gallery = useGalleryView();
  const [apps, showApps] = useState(false);
  const [tab, navigate] = useState<Exclude<Tab, 'apps'>>('inbox');
  const [media, showMedia] = useState<Scope>();
  const [handled, acknowledge] = useState(0);
  const incoming =
    status?.incoming && status.incoming !== handled ? status.incoming : 0;
  const [entry, open] = useState<Entry>();
  const id = entry?.id;
  const [match, focus] = useState<{ item: Entry; query: string }>();
  const [thread, selectThread] = useState<Thread>();

  const [changes, changed] = useReducer((n: number) => n + 1, 0);
  const revision = resume + changes;
  const task = useTask();
  const secondary = tab === 'home' || tab === 'settings' || tab === 'find';

  const choose = () => showApps(true);
  const [origin, remember] = useState<Primary>('inbox');
  const settings = () => {
    if (!secondary) remember(tab);
    navigate('settings');
  };
  const save = (key: string, value: string) =>
    task(async () => {
      await Native.preference(key, value);
      refresh();
    });
  const togglePrivacy = () =>
    save('private', config.privateMode ? 'no' : 'yes');
  const back = () => open(undefined);
  const closeThread = useCallback(() => {
    selectThread(undefined);
    focus(undefined);
    if (tab === 'inbox') changed();
  }, [tab]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (apps) {
        showApps(false);
        return true;
      }
      if (media || incoming || tab === 'media') return false;
      if (id !== undefined) {
        back();
        return true;
      }
      if (thread) {
        closeThread();
        return true;
      }
      if (tab !== 'inbox') {
        if (secondary) navigate(origin);
        else navigate('inbox');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [id, tab, thread, secondary, apps, origin, closeThread, media, incoming]);

  function show() {
    if (apps)
      return (
        <>
          <Header
            page="apps"
            detail={false}
            settings={settings}
            back={() => showApps(false)}
            togglePrivacy={togglePrivacy}
          />
          <Apps sources={config.sources} refresh={refresh} />
        </>
      );
    if (media || incoming || tab === 'media') {
      const standalone = tab === 'media' && !media;
      return (
        <Gallery
          scope={media || {}}
          sources={config.sources}
          granted={status.granted}
          view={standalone ? gallery : undefined}
          revision={revision + status.revision + (status.mediaRevision ?? 0)}
          incoming={incoming}
          acknowledge={() => {
            acknowledge(incoming);
            readStatus();
          }}
          close={() => {
            if (media) showMedia(undefined);
            else navigate('inbox');
            changed();
          }}
          footer={
            standalone ? (
              <Navigation current="media" change={navigate} />
            ) : undefined
          }
        />
      );
    }
    return (
      <MediaRoute.Provider value={showMedia}>
        {(!thread || entry) && (
          <Header
            page={tab}
            detail={!!entry}
            settings={settings}
            back={entry ? back : secondary ? () => navigate(origin) : undefined}
            togglePrivacy={togglePrivacy}
          />
        )}
        {tab === 'inbox' && (
          <View style={[s.fill, thread && styles.hidden]}>
            <Threads
              view={inbox}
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
              savedFilters={tab === 'saved' ? savedFilters : undefined}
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
    <SavingProvider
      active={active}
      status={status}
      count={config.sources.filter(app => app.enabled).length}
      check={readStatus}
      choose={choose}
    >
      {show()}
    </SavingProvider>
  );
}

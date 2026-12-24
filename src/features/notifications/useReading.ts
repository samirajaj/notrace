import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useTask, useTheme } from '../../components/ui';
import Native, { Entry, Thread } from '../../native/NativeArchive';
import { hiddenPreview } from './Categories';

export function useReading(
  thread: Thread | undefined,
  automatic: boolean,
  changed?: (item: Thread) => void,
) {
  const { t, privateMode } = useTheme();
  const task = useTask();
  const [seen, track] = useState(new Set<string>());
  const pending = useRef(new Set<string>()).current;
  const key = (entry: Entry) => entry.id + '/' + entry.ordinal;
  const masked = useRef(privateMode);
  masked.current = privateMode;
  const enabled = useRef(false);
  enabled.current = automatic;
  const count = Math.max(0, (thread?.unread || 0) - seen.size);
  const markAll = () => {
    if (!thread) return;
    Alert.alert(t.markAll, t.confirmRead, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.markAll,
        onPress: () =>
          task(async () => {
            await Native.readThread(thread.packageName, thread.thread);
            track(new Set());
            changed?.({ ...thread, unread: 0, firstUnread: null });
          }),
      },
    ]);
  };
  // Only explicit opt-in permits automatic updates. A search result or masked row is not a read.
  const viewable = useRef(
    ({ viewableItems }: { viewableItems: ReadonlyArray<{ item: Entry }> }) => {
      if (!enabled.current || !thread) return;
      const items = viewableItems
        .map(v => v.item)
        .filter(
          item =>
            item.unread &&
            !pending.has(key(item)) &&
            !hiddenPreview(item.kind, masked.current),
        );
      if (!items.length) return;
      const keys = items.map(key);
      keys.forEach(id => pending.add(id));
      task(async () => {
        try {
          await Native.mark(
            items.map(({ id, ordinal }) => ({ id, ordinal })),
            true,
          );
          track(prev => new Set([...prev, ...keys]));
        } catch (error) {
          keys.forEach(id => pending.delete(id));
          throw error;
        }
      });
    },
  ).current;
  return {
    count,
    markAll,
    viewable,
    unseen: (item: Entry) =>
      !!thread?.unread && !!item.unread && !seen.has(key(item)),
  };
}

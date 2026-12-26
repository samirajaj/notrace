import React from 'react';
import { Alert } from 'react-native';
import { Action, useTheme, useTask } from '../../components/ui';
import Native, { Thread } from '../../native/NativeArchive';

export function ThreadActions({
  thread,
  update,
}: {
  thread: Thread;
  update: (item: Thread) => void;
}) {
  const { t } = useTheme();
  const task = useTask();
  function toggle(field: 'excluded' | 'pinned') {
    const value = !thread[field];
    task(async () => {
      await Native.threadOption(
        thread.packageName,
        thread.thread,
        field,
        value,
      );
      update({ ...thread, [field]: Number(value) });
    });
  }
  const scope = thread.thread.startsWith('a:')
    ? t.channelScope
    : !thread.thread.startsWith('n:')
    ? t.exclusionScope
    : t.sessionScope;
  return (
    <Action
      label={t.chatOptions}
      kind="icon"
      icon="more"
      onPress={() =>
        Alert.alert(thread.label, scope, [
          {
            text: thread.pinned ? t.unpin : t.pin,
            onPress: () => toggle('pinned'),
          },
          {
            text: thread.excluded ? t.resumeChat : t.pauseChat,
            onPress: () => toggle('excluded'),
          },
          { text: t.cancel },
        ])
      }
    />
  );
}

import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { Action, Label, s, useTheme, useTask } from '../../components/ui';
import { Sheet } from '../../components/Sheet';
import Native, { Thread } from '../../native/NativeArchive';
import { MediaRoute } from '../media/MediaRoute';
import { mediaCopy } from '../media/copy';

export type ChatActions = {
  thread: Thread;
  update: (thread: Thread) => void;
  count: number;
  markAll: () => void;
  first?: () => void;
  jump: () => void;
};
export function ThreadActions({
  thread,
  update,
  count,
  markAll,
  first,
  jump,
}: ChatActions) {
  const { t, locale, rtl } = useTheme();
  const media = React.useContext(MediaRoute);
  const [open, show] = useState(false);
  const close = () => show(false);
  const task = useTask();
  function run(fn: () => void) {
    close();
    fn();
  }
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
    <>
      <Action
        label={t.chatOptions}
        kind="icon"
        icon="more"
        onPress={() => show(true)}
      />
      {open && (
        <Sheet title={t.chatOptions} close={close}>
          <ScrollView contentContainerStyle={s.stack}>
            {first && (
              <Action
                icon="mail"
                label={t.firstUnread}
                onPress={() => run(first)}
              />
            )}
            <Action icon="calendar" label={t.jump} onPress={() => run(jump)} />
            <Action
              icon="folder"
              label={mediaCopy(rtl).title}
              onPress={() =>
                run(() =>
                  media({
                    pkg: thread.packageName,
                    thread: thread.thread,
                    name: thread.name,
                  }),
                )
              }
            />
            <Action
              icon="pin"
              label={thread.pinned ? t.unpin : t.pin}
              onPress={() => run(() => toggle('pinned'))}
            />
            {count > 0 && (
              <Action
                icon="read"
                label={t.markAll + ' · ' + count.toLocaleString(locale)}
                onPress={() => run(markAll)}
              />
            )}
            <Action
              icon={thread.excluded ? 'play' : 'pause'}
              label={thread.excluded ? t.resumeChat : t.pauseChat}
              onPress={() => run(() => toggle('excluded'))}
            />
            <Label muted style={s.caption}>
              {scope}
            </Label>
          </ScrollView>
        </Sheet>
      )}
    </>
  );
}

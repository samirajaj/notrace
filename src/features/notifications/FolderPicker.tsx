import { Sheet } from '../../components/Sheet';
import React, { useCallback, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import {
  Action,
  Busy,
  Failure,
  s,
  useResource,
  useTask,
  useTheme,
} from '../../components/ui';
import Native, { ItemKey } from '../../native/NativeArchive';

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    minHeight: 48,
  },
});

export function FolderPicker({
  close,
  done,
  items,
  folder,
}: {
  close: () => void;
  done: (id: number, label?: string) => void;
  items: ItemKey[];
  folder: number;
}) {
  const { t, colors, rtl } = useTheme();
  const [name, setName] = useState('');
  const task = useTask();
  const { value, error, refresh } = useResource(
    useCallback(() => Native.folders(), []),
  );
  const adding = items.length > 0;
  const choose = (id: number, label: string) =>
    task(async () => {
      if (adding) {
        await Native.assignFolder(id, items, true);
        ToastAndroid.show(t.added, ToastAndroid.SHORT);
      }
      done(id, label);
    });
  return (
    <Sheet title={adding ? t.moveTo : t.folders} close={close}>
      <View style={s.row}>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={60}
          placeholder={t.newFolder}
          accessibilityLabel={t.newFolder}
          placeholderTextColor={colors.textSecondary}
          style={[
            s.fill,
            styles.input,
            s.body,
            rtl ? s.arabicInput : s.english,
            { color: colors.text, borderColor: colors.border },
          ]}
        />
        <Action
          label={t.create}
          kind="icon"
          icon="plus"
          disabled={!name.trim()}
          onPress={() =>
            task(async () =>
              choose(await Native.createFolder(name.trim()), name.trim()),
            )
          }
        />
      </View>
      <ScrollView
        contentContainerStyle={s.stack}
        keyboardShouldPersistTaps="handled"
      >
        {!adding && (
          <Action
            label={t.favorites}
            selected={!folder}
            onPress={() => done(0)}
          />
        )}
        {error ? (
          <Failure retry={refresh} />
        ) : !value ? (
          <Busy />
        ) : (
          value.map(f => (
            <View key={f.id} style={s.row}>
              <View style={s.fill}>
                <Action
                  label={f.name + ' · ' + f.total}
                  selected={folder === f.id}
                  onPress={() => choose(f.id, f.name)}
                />
              </View>
              {!adding && (
                <Action
                  label={t.deleteFolder}
                  kind="icon"
                  icon="trash"
                  onPress={() =>
                    Alert.alert(t.deleteFolder, t.keepEntries, [
                      { text: t.cancel },
                      {
                        text: t.remove,
                        onPress: () =>
                          task(async () => {
                            await Native.deleteFolder(f.id);
                            if (f.id === folder) done(0);
                            else refresh();
                          }),
                      },
                    ])
                  }
                />
              )}
            </View>
          ))
        )}
      </ScrollView>
    </Sheet>
  );
}

export async function copySelection(items: ItemKey[], copied: string) {
  const lines: string[] = [];
  // Fetch full text on explicit copy only, never copy a truncated list preview.
  for (const { id, ordinal } of [...items].sort(
    (a, b) => a.id - b.id || a.ordinal - b.ordinal,
  )) {
    const row = await Native.detail(id, ordinal);
    const message = row.messages[0];
    lines.push(
      (message
        ? [message.sender, message.body]
        : [row.title, row.expanded || row.body || row.summary]
      )
        .filter(Boolean)
        .join(' · '),
    );
  }
  await Native.copyText(lines.join('\n'));
  ToastAndroid.show(copied, ToastAndroid.SHORT);
}

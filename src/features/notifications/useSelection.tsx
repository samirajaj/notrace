import React, { useEffect, useState } from 'react';
import { BackHandler, View, Alert } from 'react-native';
import { Action, Label, s, useTheme, useTask } from '../../components/ui';
import Native, { ItemKey } from '../../native/NativeArchive';
import { copySelection, FolderPicker } from './FolderPicker';

export function useSelection(saved: boolean) {
  const [items, setItems] = useState<ItemKey[]>([]);
  const [folder, choose] = useState(0);
  const [name, setName] = useState('');
  const [picker, show] = useState(false);
  const [version, changed] = useState(0);
  const { t } = useTheme();
  const task = useTask();
  const active = items.length > 0;
  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setItems([]);
      return true;
    });
    return () => sub.remove();
  }, [active]);
  const same = (a: ItemKey, b: ItemKey) =>
    a.id === b.id && a.ordinal === b.ordinal;
  const contains = (item: ItemKey) => items.some(i => same(i, item));
  function toggle({ id, ordinal }: ItemKey) {
    const key = { id, ordinal };
    if (contains(key)) setItems(items.filter(i => !same(i, key)));
    else if (items.length < 100) setItems([...items, key]);
    else Alert.alert(t.selected, '100 / 100');
  }
  const done = (id: number, label = '') => {
    if (!active) {
      choose(id);
      setName(label);
    }
    show(false);
    setItems([]);
    changed(version + 1);
  };
  const controls = (
    <>
      {picker && (
        <FolderPicker
          folder={folder}
          items={items}
          close={() => show(false)}
          done={done}
        />
      )}
      {active ? (
        <View>
          <View style={[s.row, s.wrap]}>
            <Action
              label={t.cancel}
              icon="close"
              kind="icon"
              onPress={() => setItems([])}
            />
            <Label accessibilityLabel={t.selected} style={s.bold}>
              {items.length}
            </Label>
            <View style={s.fill} />
            <Action
              kind="icon"
              icon="folder"
              label={t.moveTo}
              onPress={() => show(true)}
            />
            <Action
              kind="icon"
              icon="copy"
              label={t.copy}
              onPress={() =>
                task(async () => {
                  await copySelection(items, t.copied);
                  setItems([]);
                })
              }
            />
            {folder > 0 && (
              <Action
                kind="icon"
                icon="unfile"
                label={t.unfile}
                onPress={() =>
                  task(async () => {
                    await Native.assignFolder(folder, items, false);
                    done(folder);
                  })
                }
              />
            )}
          </View>
        </View>
      ) : saved ? (
        <View style={s.row}>
          <Action
            kind="icon"
            icon="folder"
            label={t.folders}
            selected={folder > 0}
            onPress={() => show(true)}
          />
          <Label muted style={[s.caption, s.fill]}>
            {name || t.hold}
          </Label>
        </View>
      ) : null}
    </>
  );
  return { folder, controls, contains, toggle, active, version };
}

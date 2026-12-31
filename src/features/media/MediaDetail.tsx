import React, { useCallback, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, View } from 'react-native';
import Media, { MediaItem } from '../../native/NativeMedia';
import {
  Action,
  Busy,
  Card,
  Failure,
  Glyph,
  Label,
  Search,
  s,
  useResource,
  useTask,
  useTheme,
} from '../../components/ui';
import { formatSize } from '../statistics/Statistics';
import { kindName, mediaCopy, originName } from './copy';

const styles = StyleSheet.create({
  thumb: { width: 56, height: 56, borderRadius: 12 },
  image: { width: '100%', height: 350 },
});

export function Artwork({
  item,
  large = false,
}: {
  item: MediaItem;
  large?: boolean;
}) {
  const { privateMode, rtl, t } = useTheme();
  const copy = mediaCopy(rtl);
  const image = ['photo', 'gif', 'sticker'].includes(item.kind);
  const show = image && (large || !privateMode);
  const { value, error } = useResource(
    useCallback(
      () => (show ? Media.image(item.id, large) : Promise.resolve('')),
      [item.id, show, large],
    ),
  );
  if (show && value)
    return (
      <Image
        source={{ uri: value }}
        resizeMode={large ? 'contain' : 'cover'}
        style={large ? styles.image : styles.thumb}
        accessibilityLabel={kindName(copy, item.kind)}
      />
    );
  if (large)
    return show ? (
      error || value === '' ? (
        <Label muted>{t.noContent}</Label>
      ) : (
        <Busy />
      )
    ) : null;
  return (
    <View style={[s.center, styles.thumb]}>
      <Glyph
        name={
          privateMode
            ? 'lock'
            : ['audio', 'video', 'voice'].includes(item.kind)
            ? 'play'
            : 'archive'
        }
      />
    </View>
  );
}

function LinkPicker({ id, finish }: { id: number; finish: () => void }) {
  const { t, rtl, locale } = useTheme();
  const copy = mediaCopy(rtl);
  const task = useTask();
  const [query, search] = useState('');
  const { value, error, refresh } = useResource(
    useCallback(() => Media.candidates(id, query), [id, query]),
  );
  return (
    <Card>
      <Label style={s.heading}>{copy.link}</Label>
      <Label muted>{copy.suggest}</Label>
      <Search value={query} set={search} placeholder={t.search} />
      {error ? (
        <Failure retry={refresh} />
      ) : !value ? (
        <Busy />
      ) : value.length === 0 ? (
        <Label muted>{t.noResults}</Label>
      ) : (
        value.map(n => {
          const label =
            n.label +
            ' · ' +
            n.title +
            '\n' +
            new Date(n.updated).toLocaleString(locale);
          return (
            <Action
              key={n.id}
              label={label}
              onPress={() =>
                Alert.alert(copy.confirm, label, [
                  { text: t.cancel, style: 'cancel' },
                  {
                    text: t.apply,
                    onPress: () =>
                      task(async () => {
                        await Media.link(id, n.id);
                        finish();
                      }),
                  },
                ])
              }
            />
          );
        })
      )}
    </Card>
  );
}

export function MediaDetail({
  item,
  finish,
  save,
}: {
  item: MediaItem;
  finish: () => void;
  save: () => void;
}) {
  const { rtl, t, locale } = useTheme();
  const copy = mediaCopy(rtl);
  const task = useTask();
  const [linking, link] = useState(false);
  const change = (action: () => Promise<boolean>) =>
    task(async () => {
      await action();
      finish();
    });
  const playable = ['audio', 'video', 'voice'].includes(item.kind);
  return (
    <ScrollView
      contentContainerStyle={s.inset}
      keyboardShouldPersistTaps="handled"
    >
      <Card>
        <Artwork item={item} large />
        <Label selectable style={s.heading}>
          {item.name}
        </Label>
        <Label>
          {originName(copy, item.source)} · {kindName(copy, item.kind)}
        </Label>
        <Label muted>
          {formatSize(item.bytes, locale)} · {item.mime}
        </Label>
        <Label muted>
          {copy.date} · {new Date(item.created).toLocaleString(locale)}
        </Label>
        {!!item.pkg && (
          <Label muted selectable>
            {item.pkg}
          </Label>
        )}
        {item.notification != null && (
          <Label>
            {copy.linked} · {item.chat}
          </Label>
        )}
        {playable && (
          <Action
            kind="solid"
            icon="play"
            label={copy.play}
            onPress={() =>
              task(async () => {
                if (!(await Media.play(item.id))) Alert.alert(t.noContent);
              })
            }
          />
        )}
      </Card>
      <Action
        icon="star"
        label={t.favorites}
        selected={!!item.starred}
        onPress={() => change(() => Media.favorite(item.id, !item.starred))}
      />
      {item.source !== 'preview' &&
        (item.notification != null ? (
          <Action
            icon="unfile"
            label={copy.unlink}
            onPress={() => change(() => Media.link(item.id, 0))}
          />
        ) : (
          <Action
            icon="bell"
            label={copy.link}
            selected={linking}
            onPress={() => link(!linking)}
          />
        ))}
      {linking && <LinkPicker id={item.id} finish={finish} />}
      <Action icon="copy" label={copy.export} onPress={save} />
      <Action
        icon="trash"
        label={t.remove}
        kind="plain"
        onPress={() =>
          Alert.alert(t.remove, copy.remove, [
            { text: t.cancel, style: 'cancel' },
            {
              text: t.remove,
              style: 'destructive',
              onPress: () => change(() => Media.remove(item.id)),
            },
          ])
        }
      />
    </ScrollView>
  );
}

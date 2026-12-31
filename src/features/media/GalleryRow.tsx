import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Glyph, Label, s, useTheme } from '../../components/ui';
import type { MediaItem } from '../../native/NativeMedia';
import { formatSize } from '../statistics/Statistics';
import { Artwork } from './MediaDetail';
import { kindName, mediaCopy, originName } from './copy';

const styles = StyleSheet.create({ item: { paddingVertical: 12 } });
export const GalleryRow = React.memo(function Row({
  row,
  label,
  open,
}: {
  row: MediaItem;
  label: string;
  open: (item: MediaItem) => void;
}) {
  const { privateMode, rtl, locale } = useTheme();
  const copy = mediaCopy(rtl);
  return (
    <Pressable accessibilityRole="button" onPress={() => open(row)}>
      <Card style={[s.row, styles.item]}>
        <Artwork item={row} />
        <View style={s.fill}>
          <Label numberOfLines={1} style={s.bold}>
            {privateMode ? kindName(copy, row.kind) : row.name}
          </Label>
          <Label numberOfLines={2} style={s.caption}>
            {label} · {originName(copy, row.source)}
          </Label>
          <Label muted style={s.caption}>
            {formatSize(row.bytes, locale)} ·{' '}
            {new Date(row.created).toLocaleDateString(locale)}
          </Label>
        </View>
        {!!row.starred && <Glyph name="star" size={18} />}
      </Card>
    </Pressable>
  );
});

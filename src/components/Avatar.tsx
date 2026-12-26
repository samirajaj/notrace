import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { AppIcon, Label, s, useTheme } from './ui';
import { tokens } from '../../design/tokens';
import Native from '../native/NativeArchive';

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    end: -3,
    bottom: -2,
    borderRadius: 10,
    padding: 2,
  },
  badgeIcon: { width: 18, height: 18, borderRadius: 6 },
  fallback: { overflow: 'hidden' },
});
const cache = new Map<string, string>();

function useThumbnail(key?: string | null) {
  const [, ready] = useState('');
  useEffect(() => {
    if (!key || cache.has(key)) return;
    let live = true;
    Native.thumbnail(key)
      .then(uri => {
        if (!live || !uri) return;
        if (cache.size >= 80) cache.delete(cache.keys().next().value!);
        cache.set(key, uri);
        ready(key);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [key]);
  return key ? cache.get(key) : undefined;
}

export function Avatar({
  image,
  pkg,
  appIcon,
  name,
  size = 48,
}: {
  image?: string | null;
  pkg?: string;
  appIcon?: string | null;
  name?: string | null;
  size?: number;
}) {
  const { colors, dark } = useTheme();
  const palette = dark ? tokens.avatars.dark : tokens.avatars.light;
  const index = Array.from((name || '').slice(0, 32)).reduce(
    (acc, ch) => (acc * 31 + ch.charCodeAt(0)) % palette.length,
    0,
  );
  const [backgroundColor, color] = palette[index]!;
  const photo = useThumbnail(image);
  const logo = useThumbnail(appIcon);
  const showContact = Boolean(photo || name);
  const shape = {
    width: size,
    height: size,
    borderRadius: showContact ? size / 2 : 12,
  };
  return (
    <View style={[shape, s.center]}>
      {photo ? (
        <Image accessible={false} source={{ uri: photo }} style={shape} />
      ) : name ? (
        <View style={[shape, s.center, styles.fallback, { backgroundColor }]}>
          <Label style={[s.heading, { color }]}>
            {Array.from(name.trim())[0]}
          </Label>
        </View>
      ) : logo ? (
        <Image accessible={false} source={{ uri: logo }} style={shape} />
      ) : pkg ? (
        <AppIcon pkg={pkg} />
      ) : null}
      {showContact && pkg && (
        <View style={[styles.badge, { backgroundColor: colors.surface }]}>
          {logo ? (
            <Image
              accessible={false}
              source={{ uri: logo }}
              style={styles.badgeIcon}
            />
          ) : (
            <AppIcon pkg={pkg} small />
          )}
        </View>
      )}
    </View>
  );
}

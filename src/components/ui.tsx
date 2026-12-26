import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Text,
  View,
  Pressable,
  TextInput,
  StyleSheet,
  Image,
  ActivityIndicator,
  Alert,
  ToastAndroid,
} from 'react-native';
import type { TextProps, ViewProps } from 'react-native';
import { tokens } from '../../design/tokens';
import { appearance, layout } from '../theme/theme';
import { icons } from '../theme/icons';
import Native from '../native/NativeArchive';

export const Theme = createContext(appearance('system', 'en', null));
export const useTheme = () => useContext(Theme);
export const s = StyleSheet.create({
  fill: { flex: 1 },
  rtl: { direction: 'rtl' },
  ltr: { direction: 'ltr' },
  // Android Fabric mirrors Text alignment with the container direction.
  arabic: { textAlign: 'left', writingDirection: 'rtl' },
  arabicInput: { textAlign: 'right', writingDirection: 'rtl' },
  english: { textAlign: 'left', writingDirection: 'ltr' },
  grow: { flexGrow: 1 },
  wrap: { flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', gap: layout.gap },
  stack: { gap: layout.padding },
  inset: {
    paddingHorizontal: layout.gutter,
    paddingVertical: layout.padding,
    gap: layout.padding,
  },
  card: {
    padding: layout.padding,
    gap: layout.gap,
    borderRadius: layout.rounded,
  },
  center: { alignItems: 'center', justifyContent: 'center', gap: layout.gap },
  title: { fontSize: tokens.typography.title, fontWeight: '700' },
  heading: { fontSize: 18, fontWeight: '600' },
  caption: { fontSize: tokens.typography.caption },
  body: { fontSize: tokens.typography.body },
  enlarged: { fontSize: tokens.typography.body + 3 },
  bold: { fontWeight: '600' },
  centered: { textAlign: 'center' },
  control: {
    minHeight: layout.target,
    minWidth: layout.target,
    borderRadius: layout.rounded,
    alignItems: 'center',
    justifyContent: 'center',
  },
  button: { paddingHorizontal: layout.padding, paddingVertical: layout.gap },
  mini: { width: 18, height: 18, borderRadius: 6 },
  icon: { width: 40, height: 40, borderRadius: 10 },
  faded: { opacity: 0.65 },
  flip: { transform: [{ scaleX: -1 }] },
});

export function Label({
  muted,
  style,
  ...props
}: TextProps & { muted?: boolean }) {
  const { colors, rtl, large } = useTheme();
  return (
    <Text
      {...props}
      style={[
        s.body,
        large && s.enlarged,
        {
          color: muted ? colors.textSecondary : colors.text,
        },
        rtl ? s.arabic : s.english,
        style,
      ]}
    />
  );
}
export function Card({ style, ...props }: ViewProps) {
  const { colors } = useTheme();
  return (
    <View
      {...props}
      style={[s.card, { backgroundColor: colors.surface }, style]}
    />
  );
}
export type IconName = keyof typeof icons;
export function Glyph({
  name,
  color,
  size = 22,
}: {
  name: IconName;
  color?: string;
  size?: number;
}) {
  const { rtl, colors } = useTheme();
  return (
    <Image
      source={icons[name]}
      accessible={false}
      tintColor={color ?? colors.primary}
      style={[{ width: size, height: size }, rtl && name === 'back' && s.flip]}
    />
  );
}
export function Action({
  label,
  onPress,
  icon,
  kind = 'soft',
  selected,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
} & (
  | { kind: 'icon'; icon: IconName }
  | { kind?: 'solid' | 'soft' | 'plain'; icon?: IconName }
)) {
  const { colors } = useTheme();
  const solid = kind === 'solid';
  const backgroundColor = solid
    ? colors.primary
    : selected
    ? colors.selected
    : kind === 'soft'
    ? colors.surfaceMuted
    : 'transparent';
  const color = solid
    ? colors.onPrimary
    : selected
    ? colors.selectedText
    : kind === 'soft'
    ? colors.text
    : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={
        kind === 'icon'
          ? () => ToastAndroid.show(label, ToastAndroid.SHORT)
          : undefined
      }
      style={({ pressed }) => [
        s.row,
        s.control,
        kind !== 'icon' && s.button,
        { backgroundColor },
        (pressed || disabled) && s.faded,
      ]}
    >
      {icon && <Glyph name={icon} color={color} />}
      {kind !== 'icon' && (
        <Label style={[s.bold, s.centered, { color }]}>{label}</Label>
      )}
    </Pressable>
  );
}

export function Search({
  value,
  set,
  placeholder,
  children,
  autoFocus,
}: {
  children?: React.ReactNode;
  autoFocus?: boolean;
  value: string;
  set: (v: string) => void;
  placeholder: string;
}) {
  const { colors, rtl, t } = useTheme();
  return (
    <View
      style={[s.row, styles.search, { backgroundColor: colors.surfaceMuted }]}
    >
      <Glyph name="search" color={colors.textSecondary} />
      <TextInput
        style={[
          s.fill,
          s.body,
          rtl ? s.arabicInput : s.english,
          { color: colors.text },
        ]}
        accessibilityLabel={placeholder}
        placeholderTextColor={colors.textSecondary}
        placeholder={placeholder}
        autoCorrect={false}
        autoCapitalize="none"
        autoFocus={autoFocus}
        maxLength={128}
        value={value}
        onChangeText={set}
        returnKeyType="search"
      />
      {value.length > 0 && (
        <Action
          label={t.clearSearch}
          kind="icon"
          icon="close"
          onPress={() => set('')}
        />
      )}
      {children}
    </View>
  );
}
const styles = StyleSheet.create({
  search: {
    minHeight: layout.target,
    paddingStart: layout.padding,
    paddingEnd: 4,
    borderRadius: tokens.radius.large,
    gap: 4,
  },
});

const cache = new Map<string, string>();
export function AppIcon({ pkg, small }: { pkg: string; small?: boolean }) {
  const [image, setImage] = useState(cache.get(pkg));
  useEffect(() => {
    let live = true;
    setImage(cache.get(pkg));
    if (!cache.has(pkg)) {
      Native.icon(pkg)
        .then(uri => {
          if (cache.size >= 100) cache.clear();
          cache.set(pkg, uri);
          if (live) setImage(uri);
        })
        .catch(() => {
          if (live) setImage(undefined);
        });
    }
    return () => {
      live = false;
    };
  }, [pkg]);
  return image ? (
    <Image source={{ uri: image }} style={small ? s.mini : s.icon} />
  ) : (
    <View style={[small ? s.mini : s.icon, s.center]}>
      <Glyph name="apps" size={small ? 16 : 22} />
    </View>
  );
}

export function Busy() {
  const { t, colors } = useTheme();
  return (
    <ActivityIndicator
      style={s.inset}
      color={colors.primary}
      accessibilityLabel={t.loading}
    />
  );
}
export function Failure({ retry }: { retry: () => void }) {
  const { t } = useTheme();
  return (
    <View style={s.inset}>
      <Label accessibilityRole="alert">{t.error}</Label>
      <Action kind="icon" icon="reset" label={t.retry} onPress={retry} />
    </View>
  );
}
export function useTask() {
  const { t } = useTheme();
  return (task: () => Promise<unknown>) => {
    task().catch(() => Alert.alert(t.error));
  };
}
export function useResource<T>(load: () => Promise<T>, revision = 0) {
  const [value, setValue] = useState<T>();
  const [error, setError] = useState(false);
  const [attempt, refresh] = React.useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    let live = true;
    setError(false);
    load()
      .then(data => {
        if (live) setValue(data);
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [load, attempt, revision]);
  return { value, error, refresh };
}

import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Action, Label, s, useTheme } from './ui';

const styles = StyleSheet.create({
  shade: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#090C2166' },
  sheet: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    maxHeight: '90%',
    borderTopStartRadius: 24,
    borderTopEndRadius: 24,
  },
});
type Props = React.PropsWithChildren<{
  title: string;
  close: () => void;
  tools?: React.ReactNode;
}>;
export function Sheet({ title, close, tools, children }: Props) {
  const { colors, rtl, t } = useTheme();
  const { bottom, left, right } = useSafeAreaInsets();
  // Side navigation and display cutouts can switch edges independently of the app language.
  const pad = Math.max(left, right);
  return (
    <Modal transparent animationType="slide" onRequestClose={close}>
      <View
        style={[styles.shade, rtl ? s.rtl : s.ltr, { paddingHorizontal: pad }]}
      >
        <Pressable
          accessible={false}
          style={StyleSheet.absoluteFill}
          onPress={close}
        />
        <View
          style={[
            styles.sheet,
            s.inset,
            { backgroundColor: colors.surface, paddingBottom: bottom + 12 },
          ]}
        >
          <View style={s.row}>
            <Label accessibilityRole="header" style={[s.heading, s.fill]}>
              {title}
            </Label>
            {tools}
            <Action label={t.close} kind="icon" icon="close" onPress={close} />
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

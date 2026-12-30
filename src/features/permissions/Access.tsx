import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Glyph, Label, s, useTheme } from '../../components/ui';
import { savingCopy } from './copy';
import { useSavingControls } from './SavingProvider';

const styles = StyleSheet.create({
  row: { minHeight: 48, gap: 12, paddingVertical: 10 },
  prompt: {
    marginHorizontal: 16,
    marginVertical: 8,
    padding: 12,
    borderRadius: 12,
  },
  text: { gap: 3 },
  hint: { fontSize: 14 },
  next: { transform: [{ rotate: '180deg' }] },
});

export function Access({ placement }: { placement: 'settings' | 'inbox' }) {
  const { colors, rtl, large } = useTheme();
  const saving = useSavingControls();
  if (!saving) return null;
  const { state, open, choose } = saving;
  const inbox = placement === 'inbox';
  const c = savingCopy(rtl);
  const title = inbox ? c[state] : c.title;
  const tones = {
    off: [colors.notice, colors.noticeText, 'pause'],
    stalled: [colors.notice, colors.noticeText, 'info'],
    limited: [colors.notice, colors.noticeText, 'settings'],
    failure: [colors.problem, colors.problemText, 'storage'],
    choose: [colors.selected, colors.selectedText, 'apps'],
    checking: [colors.surface, colors.textSecondary, 'bell'],
    ready: [colors.surface, colors.success, 'check'],
  } as const;
  const [backgroundColor, color, icon] = tones[state];
  let hint = state === 'off' ? c.disabled : c[state];
  if (inbox) {
    if (state === 'checking' || state === 'ready') return null;
    hint = c[`${state}Hint`];
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      onPress={inbox && state === 'choose' ? choose : open}
      style={({ pressed }) => [
        s.row,
        styles.row,
        inbox && styles.prompt,
        inbox && { backgroundColor },
        pressed && s.faded,
      ]}
    >
      <Glyph
        name={inbox ? icon : 'bell'}
        color={inbox ? color : colors.primary}
      />
      <View style={[s.fill, styles.text]}>
        <Label style={s.bold}>{title}</Label>
        <Label style={[!large && styles.hint, { color }]}>{hint}</Label>
      </View>
      <View style={styles.next}>
        <Glyph
          name="back"
          size={18}
          color={inbox ? color : colors.textSecondary}
        />
      </View>
    </Pressable>
  );
}

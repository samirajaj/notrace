import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Glyph, IconName, Label, s, useTheme } from './ui';

const styles = StyleSheet.create({
  panel: { paddingVertical: 4, gap: 0 },
  header: { minHeight: 50, gap: 12, paddingVertical: 4 },
  body: { paddingBottom: 12, gap: 10 },
  expanded: { transform: [{ rotate: '180deg' }] },
});
type Props = React.PropsWithChildren<{
  icon: IconName;
  title: string;
  summary?: string;
  initial?: boolean;
}>;
export function Disclosure({
  title,
  icon,
  initial = false,
  children,
  summary,
}: Props) {
  const [open, setOpen] = useState(initial);
  const { colors } = useTheme();
  return (
    <Card style={styles.panel}>
      <Pressable
        style={[s.row, styles.header]}
        accessibilityState={{ expanded: open }}
        accessibilityRole="button"
        onPress={() => setOpen(!open)}
      >
        <Glyph name={icon} />
        <View style={s.fill}>
          <Label style={s.bold}>{title}</Label>
          {!open && summary && (
            <Label muted style={s.caption}>
              {summary}
            </Label>
          )}
        </View>
        <View style={open && styles.expanded}>
          <Glyph size={18} name="expand" color={colors.textSecondary} />
        </View>
      </Pressable>
      {open && <View style={styles.body}>{children}</View>}
    </Card>
  );
}

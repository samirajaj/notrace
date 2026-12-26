import React, { useState } from 'react';
import { Pressable, StyleSheet, ScrollView, View, Switch } from 'react-native';
import { Glyph, Label, IconName, s, useTheme } from '../../components/ui';
import { Sheet } from '../../components/Sheet';

const styles = StyleSheet.create({
  row: { minHeight: 48, gap: 12 },
  value: { flexShrink: 1 },
  hint: { paddingBottom: 6 },
});
export function Toggle({
  label,
  checked,
  change,
  hint,
}: {
  label: string;
  checked?: boolean;
  change: (on: boolean) => void;
  hint?: string;
}) {
  const { colors } = useTheme();
  return (
    <View>
      <View style={[s.row, styles.row]}>
        <Label style={s.fill}>{label}</Label>
        <Switch
          accessibilityLabel={label}
          style={s.control}
          trackColor={{ true: colors.primary, false: colors.textSecondary }}
          thumbColor={colors.surface}
          value={!!checked}
          onValueChange={change}
        />
      </View>
      {hint && (
        <Label muted style={[s.caption, styles.hint]}>
          {hint}
        </Label>
      )}
    </View>
  );
}

export function Choice({
  title,
  icon,
  value,
  options,
  change,
}: {
  title: string;
  icon: IconName;
  value: string;
  options: Record<string, string>;
  change: (key: string) => void;
}) {
  const [open, show] = useState(false);
  const { colors } = useTheme();
  return (
    <>
      <Pressable
        style={[s.row, styles.row]}
        accessibilityRole="button"
        onPress={() => show(true)}
      >
        <Glyph name={icon} color={colors.textSecondary} />
        <Label style={s.fill}>{title}</Label>
        <Label style={[styles.value, { color: colors.primary }]}>
          {options[value]}
        </Label>
        <Glyph name="expand" size={16} color={colors.textSecondary} />
      </Pressable>
      {open && (
        <Sheet title={title} close={() => show(false)}>
          <ScrollView>
            {Object.entries(options).map(([key, label]) => (
              <Pressable
                key={key}
                style={[s.row, styles.row]}
                accessibilityRole="radio"
                accessibilityState={{ checked: key === value }}
                onPress={() => {
                  show(false);
                  if (key !== value) change(key);
                }}
              >
                <Label style={[s.fill, key === value && s.bold]}>{label}</Label>
                {key === value && <Glyph name="check" />}
              </Pressable>
            ))}
          </ScrollView>
        </Sheet>
      )}
    </>
  );
}

import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { AppIcon, Glyph, Label, s, useTheme } from '../../components/ui';
import type { Source } from '../../native/NativeArchive';

const styles = StyleSheet.create({
  option: { minHeight: 48, gap: 12, paddingVertical: 4 },
});
export function SourceChoices({
  sources,
  current,
  choose,
}: {
  sources: Source[];
  current: string;
  choose: (pkg: string) => void;
}) {
  const { colors, t } = useTheme();
  return (
    <View>
      {[{ packageName: '', label: t.allApps }, ...sources].map(
        ({ packageName: pkg, label }) => (
          <Pressable
            key={pkg}
            accessibilityRole="radio"
            accessibilityState={{ checked: pkg === current }}
            onPress={() => choose(pkg)}
            style={[s.row, styles.option]}
          >
            {pkg ? (
              <AppIcon pkg={pkg} />
            ) : (
              <Glyph name="apps" color={colors.textSecondary} />
            )}
            <Label style={[s.fill, pkg === current && s.bold]}>{label}</Label>
            {pkg === current && <Glyph name="check" />}
          </Pressable>
        ),
      )}
    </View>
  );
}

import React from 'react';
import { ScrollView, View } from 'react-native';
import { Action, s, useTheme } from '../../components/ui';

export const kinds = [
  'codes',
  'payments',
  'orders',
  'mail',
  'system',
  'other',
] as const;
export function hiddenPreview(kind: string | undefined, privateMode: boolean) {
  return privateMode || kind === 'codes' || kind === 'payments';
}

export function Categories({
  value,
  select,
}: {
  value: string;
  select: (value: string) => void;
}) {
  const { categories, t } = useTheme();
  if (!categories) return null;
  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.row}
      >
        {(['all', 'chats', 'links', ...kinds] as const).map(key => (
          <Action
            key={key}
            label={t[key]}
            selected={key === (value || 'all')}
            onPress={() => select(key === 'all' ? '' : key)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

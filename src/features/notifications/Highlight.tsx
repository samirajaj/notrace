import React from 'react';
import { Text } from 'react-native';
import { s, useTheme } from '../../components/ui';

// Map folded positions back to UTF-16 offsets so emphasis never edits the saved message.
function indexed(text: string) {
  let key = '';
  const positions: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (/[ـً-ٰٟ]/.test(c)) continue;
    if (/\s/.test(c) && key.endsWith(' ')) continue;
    const value = /[أإآٱ]/.test(c)
      ? 'ا'
      : /[٠-٩۰-۹]/.test(c)
      ? String(c.charCodeAt(0) % 16)
      : /\s/.test(c)
      ? ' '
      : c.toLowerCase();
    for (let j = 0; j < value.length; j++) positions.push(i);
    key += value;
  }
  positions.push(text.length);
  return { key, positions };
}

export function matchRange(text: string, query: string) {
  const needle = indexed(query).key.trim();
  if (!needle) return;
  const { key, positions } = indexed(text);
  const start = key.indexOf(needle);
  if (start >= 0)
    return [positions[start]!, positions[start + needle.length]!] as const;
  return undefined;
}

export function Highlight({ text, query }: { text: string; query: string }) {
  const { colors } = useTheme();
  const hit = query && matchRange(text, query);
  if (!hit) return <>{text}</>;
  const [start, end] = hit;
  return (
    <>
      {text.slice(0, start)}
      <Text
        style={{
          backgroundColor: colors.selected,
          color: colors.selectedText,
          ...s.bold,
        }}
      >
        {text.slice(start, end)}
      </Text>
      {text.slice(end)}
    </>
  );
}

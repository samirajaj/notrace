import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Action, Label, s, useTheme } from '../components/ui';
import type { Tab } from './Navigation';
import { MediaRoute } from '../features/media/MediaRoute';
import { mediaCopy } from '../features/media/copy';

const styles = StyleSheet.create({
  header: { minHeight: 60, paddingHorizontal: 8, gap: 4 },
  mark: { width: 34, height: 34, borderRadius: 10, marginHorizontal: 8 },
  indent: { paddingStart: 16 },
});
type Props = {
  page: Tab;
  detail: boolean;
  back?: () => void;
  settings: () => void;
  togglePrivacy: () => void;
};
export function Header({ page, detail, back, settings, togglePrivacy }: Props) {
  const { t, colors, privateMode, rtl } = useTheme();
  const media = React.useContext(MediaRoute);
  const title = detail ? t.detail : page === 'home' ? t.archive : t[page];
  return (
    <View
      style={[
        s.row,
        styles.header,
        !back && page !== 'inbox' && styles.indent,
        { backgroundColor: colors.surface },
      ]}
    >
      {back ? (
        <Action kind="icon" label={t.back} icon="back" onPress={back} />
      ) : (
        page === 'inbox' && (
          <Image
            style={styles.mark}
            accessible={false}
            source={require('../../assets/branding/mark.png')}
          />
        )
      )}
      <Label accessibilityRole="header" style={[s.fill, s.title]}>
        {title}
      </Label>
      {!back && page === 'inbox' && (
        <Action
          kind="icon"
          icon="folder"
          label={mediaCopy(rtl).title}
          onPress={() => media({})}
        />
      )}
      {!back && page !== 'stats' && (
        <Action
          kind="icon"
          icon={privateMode ? 'eyeOff' : 'eye'}
          selected={privateMode}
          label={privateMode ? t.showPreviews : t.privateMode}
          onPress={togglePrivacy}
        />
      )}
      {!back && (
        <Action
          kind="icon"
          icon="settings"
          label={t.settings}
          onPress={settings}
        />
      )}
    </View>
  );
}

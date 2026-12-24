import React from 'react';
import { ScrollView, View } from 'react-native';
import { Action, s, useTheme } from '../../components/ui';
import { Source } from '../../native/NativeArchive';
export function Sources({
  sources,
  source,
  setSource,
}: {
  sources: Source[];
  source: string;
  setSource: (value: string) => void;
}) {
  const { t } = useTheme();
  return (
    <>
      {sources.length > 0 && (
        <View>
          <ScrollView
            horizontal
            contentContainerStyle={s.row}
            showsHorizontalScrollIndicator={false}
          >
            <Action
              label={t.allApps}
              selected={!source}
              onPress={() => setSource('')}
            />
            {sources.map(app => (
              <Action
                key={app.packageName}
                label={app.label}
                selected={source === app.packageName}
                onPress={() => setSource(app.packageName)}
              />
            ))}
          </ScrollView>
        </View>
      )}
    </>
  );
}

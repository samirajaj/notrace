import React from 'react';
import { View, StyleSheet } from 'react-native';
import type { Source } from '../../native/NativeArchive';
import type { MediaState } from '../../native/NativeMedia';
import { Action, Card, Label, Search, s, useTheme } from '../../components/ui';
import { Choice, Toggle } from '../settings/Preference';
import { mediaCopy } from './copy';
import { mediaAccess } from './mediaAccess';
import { savingCopy } from '../permissions/copy';
import type { useGalleryView } from './useGalleryView';

const styles = StyleSheet.create({ tools: { gap: 4 } });
export function GalleryControls({
  view,
  config,
  scoped,
  sources,
  granted,
  busy,
  pick,
  scan,
}: {
  view: ReturnType<typeof useGalleryView>;
  config?: MediaState;
  scoped: boolean;
  sources: Source[];
  granted: boolean;
  busy: boolean;
  pick: () => void;
  scan: () => void;
}) {
  const { t, rtl, locale } = useTheme();
  const copy = mediaCopy(rtl);
  const access = config && mediaAccess(config);
  const hint = !granted
    ? savingCopy(rtl).offHint
    : access?.missing
    ? t.missingMedia
    : access?.partial
    ? copy.limited
    : '';
  const { filter, filters, expand, update, reset, previous, narrowed } = view;
  return (
    <View style={s.stack}>
      <View style={[s.row, styles.tools]}>
        <View style={s.fill}>
          <Search
            value={filter.query}
            set={query => update({ query })}
            placeholder={copy.search}
          />
        </View>
        <Action
          kind="icon"
          icon="filter"
          label={t.filter}
          selected={filters || narrowed}
          onPress={() => expand(!filters)}
        />
        <Action
          kind="icon"
          icon="star"
          label={t.favorites}
          selected={filter.favorite}
          onPress={() => update({ favorite: !filter.favorite })}
        />
      </View>
      {filters && (
        <Card>
          {!scoped && (
            <Choice
              icon="apps"
              title={t.appFilter}
              value={filter.pkg}
              options={{
                '': t.allApps,
                '*': copy.manual,
                ...Object.fromEntries(
                  sources.map(a => [a.packageName, a.label]),
                ),
              }}
              change={pkg => update({ pkg })}
            />
          )}
          <Choice
            icon="folder"
            title={t.mediaType}
            value={filter.kind}
            options={{ '': t.all, ...copy.kinds }}
            change={kind => update({ kind })}
          />
          <Choice
            icon="calendar"
            title={copy.recent}
            value={String(filter.days)}
            options={{
              '0': t.anytime,
              ...Object.fromEntries(
                [1, 7, 30, 90].map(n => [
                  n,
                  n.toLocaleString(locale) + ' ' + t.days,
                ]),
              ),
            }}
            change={days => update({ days: Number(days) })}
          />
          {!scoped && (
            <Toggle
              label={copy.unlinked}
              checked={filter.unlinked}
              change={unlinked => update({ unlinked })}
            />
          )}
          <Action label={t.reset} icon="reset" onPress={reset} />
        </Card>
      )}
      {!scoped && (
        <View style={[s.row, s.wrap]}>
          <Action
            label={copy.import}
            disabled={busy}
            icon="plus"
            onPress={pick}
          />
          {granted && access?.available && (
            <Action
              label={copy.scan}
              disabled={busy}
              icon="reset"
              onPress={scan}
            />
          )}
        </View>
      )}
      {!scoped && !!config?.rules.length && !!hint && (
        <Card>
          <Label>{hint}</Label>
          <Action
            icon="settings"
            label={copy.settings}
            onPress={() => view.configure(true)}
          />
        </Card>
      )}
      {config?.failed && <Label muted>{copy.failed}</Label>}
      {filter.before > 0 && (
        <Action label={copy.previous} icon="back" onPress={previous} />
      )}
    </View>
  );
}

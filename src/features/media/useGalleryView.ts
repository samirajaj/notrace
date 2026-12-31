import { useCallback, useEffect, useState } from 'react';
import { useResource } from '../../components/ui';
import Media, { MediaFilter } from '../../native/NativeMedia';
import type { Scope } from './MediaRoute';

export const defaults: MediaFilter = {
  query: '',
  pkg: '',
  kind: '',
  thread: '',
  parent: 0,
  favorite: false,
  unlinked: false,
  days: 0,
  before: 0,
};

export function useGalleryView(scope: Scope = {}) {
  const { pkg = '', parent = 0, thread = '' } = scope;
  const [settings, configure] = useState(!!scope.settings);
  const [filters, expand] = useState(false);
  const [filter, set] = useState<MediaFilter>({
    ...defaults,
    pkg,
    parent,
    thread,
  });
  const [page, go] = useState<number[]>([]);
  const update = (patch: Partial<MediaFilter>) => {
    set(current => ({ ...current, ...patch, before: 0 }));
    go([]);
  };
  const previous = useCallback(() => {
    set({ ...filter, before: page[page.length - 1] ?? 0 });
    go(page.slice(0, -1));
  }, [filter, page]);
  function next(before: number) {
    go([...page, filter.before]);
    set({ ...filter, before });
  }
  const reset = () => update({ ...defaults, pkg, parent, thread });
  const narrowed = !!(
    filter.days ||
    filter.unlinked ||
    filter.kind ||
    filter.pkg !== pkg
  );
  return {
    filter,
    filters,
    expand,
    settings,
    configure,
    update,
    reset,
    previous,
    next,
    narrowed,
  };
}

export function useMediaPage(
  filter: MediaFilter,
  revision: number,
  visible: boolean,
) {
  const [query, apply] = useState(filter.query);
  useEffect(() => {
    if (!filter.query) {
      apply('');
      return;
    }
    const timer = setTimeout(() => apply(filter.query), 180);
    return () => clearTimeout(timer);
  }, [filter.query]);
  const waiting = query !== filter.query;
  return useResource(
    useCallback(
      () =>
        visible && !waiting ? Media.page(filter) : Promise.resolve(undefined),
      [visible, waiting, filter],
    ),
    revision,
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import Native, { Entry } from '../../native/NativeArchive';
import { interval, Range, afterDay } from './dates';

type Filters = {
  since?: number;
  focus?: Entry;
  query: string;
  source: string;
  favorites: boolean;
  range: Range;
  from?: number;
  to?: number;
  sender?: string;
  content?: string;
  sort?: string;
  thread?: string;
  folder?: number;
};

export function useArchivePages(
  {
    query,
    since = 0,
    focus,
    source,
    favorites,
    range,
    from,
    to,
    sender = '',
    content = '',
    sort = 'newest',
    thread = '',
    folder = 0,
  }: Filters,
  revision: number,
  incoming: number,
) {
  const [items, setItems] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState(false);
  const [pending, setPending] = useState(false);
  const request = useRef(0);
  const paging = useRef(false);
  const browsing = useRef(false);
  const previous = useRef(incoming);
  const invalidate = useCallback(() => {
    request.current++;
  }, []);
  const load = useCallback(
    async (cursor?: Entry) => {
      if (cursor && paging.current) return;
      const id = ++request.current;
      paging.current = Boolean(cursor);
      if (!cursor) {
        setPending(false);
        setMore(false);
      }
      setBusy(true);
      setError(false);
      const [start, end] = from && to ? [from, afterDay(to)] : interval(range);
      try {
        const page = await Native.page(
          query,
          source,
          favorites,
          since || start,
          end,
          // Start on the matching ordinal even when several messages share its timestamp.
          cursor?.posted ?? focus?.posted ?? 0,
          cursor?.id ?? focus?.id ?? 0,
          cursor?.ordinal ?? (focus ? focus.ordinal - 1 : -1),
          { thread, sender, content, sort, folder, score: cursor?.score ?? 0 },
        );
        if (request.current !== id) return;
        setItems(prev => (cursor ? [...prev, ...page] : page));
        setMore(page.length === 40);
      } catch {
        if (request.current === id) setError(true);
      } finally {
        if (request.current === id) {
          paging.current = false;
          setBusy(false);
        }
      }
    },
    [
      query,
      since,
      focus,
      source,
      favorites,
      range,
      from,
      to,
      thread,
      sender,
      content,
      sort,
      folder,
    ],
  );

  useEffect(() => {
    browsing.current = false;
    setMore(false);
    setItems([]);
    setBusy(true);
    setPending(false);
    setError(false);
    const timer = setTimeout(() => load(), query ? 250 : 0);
    return () => {
      clearTimeout(timer);
      invalidate();
    };
  }, [load, query, revision, invalidate]);

  useEffect(() => {
    if (previous.current === incoming) return;
    previous.current = incoming;
    // Do not discard older pages or cancel their request while reading history.
    if (browsing.current || paging.current) setPending(true);
    else load();
  }, [incoming, load]);

  const [hasEarlier, setEarlier] = useState(false);
  useEffect(() => setEarlier(Boolean(since)), [since, revision]);
  async function earlier() {
    if (!hasEarlier || busy || !items.length) return;
    const first = items[0]!;
    const id = ++request.current;
    setBusy(true);
    try {
      const page = await Native.page(
        '',
        source,
        false,
        0,
        0,
        first.posted,
        first.id,
        first.ordinal,
        {
          thread,
          sender: '',
          content: '',
          sort: 'newest',
          folder: 0,
          score: 0,
        },
      );
      if (request.current !== id) return;
      setEarlier(page.length === 40);
      setItems(prev => [...page.reverse(), ...prev]);
    } catch {
      if (request.current === id) setError(true);
    } finally {
      if (request.current === id) setBusy(false);
    }
  }
  function older() {
    if (!more || busy) return;
    browsing.current = true;
    return load(items.at(-1));
  }

  return {
    items,
    earlier,
    hasEarlier,
    busy,
    more,
    pending,
    error,
    browsing,
    refresh: () => load(),
    retry: more ? older : () => load(),
    older,
  };
}

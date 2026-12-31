import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import Native, { Status, Config } from '../native/NativeArchive';
import { useResource } from '../components/ui';

export type Session = {
  config: Config;
  status: Status;
  active: boolean;
  readStatus: () => void;
  refresh: () => void;
  resume: number;
};

export function sameStatus(a: Status | undefined, b: Status) {
  if (!a) return false;
  return (
    a.granted === b.granted &&
    a.connected === b.connected &&
    a.backgroundRestricted === b.backgroundRestricted &&
    a.failed === b.failed &&
    a.lastSaved === b.lastSaved &&
    a.revision === b.revision &&
    a.incoming === b.incoming &&
    a.mediaRevision === b.mediaRevision
  );
}

export function useArchiveSession() {
  const {
    value: config,
    error,
    refresh,
  } = useResource(useCallback(() => Native.config(), []));
  const [status, setStatus] = useState<Status>();
  const [failed, fail] = useState(false);
  const [resume, resumed] = useState(0);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const current = useRef<Status | undefined>(undefined);
  const pending = useRef(false);
  const readStatus = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    try {
      const next = await Native.status();
      if (!sameStatus(current.current, next)) {
        current.current = next;
        setStatus(next);
      }
      fail(false);
    } catch {
      fail(true);
    } finally {
      pending.current = false;
    }
  }, []);
  useEffect(() => {
    readStatus();
    const sub = AppState.addEventListener('change', next => {
      setActive(next === 'active');
      if (next === 'active') {
        readStatus();
        refresh();
        resumed(n => n + 1);
      }
    });
    return () => sub.remove();
  }, [readStatus, refresh]);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(readStatus, 5000);
    return () => clearInterval(timer);
  }, [active, readStatus]);
  return { config, status, error, failed, active, readStatus, refresh, resume };
}

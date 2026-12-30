import { useEffect, useRef, useState } from 'react';
import { ToastAndroid } from 'react-native';
import Native, { Status } from '../../native/NativeArchive';

export function savingState(status: Status, count: number, timedOut: boolean) {
  if (!status.granted) return 'off';
  if (!status.connected) return timedOut ? 'stalled' : 'checking';
  if (status.failed) return 'failure';
  if (!count) return 'choose';
  return status.backgroundRestricted ? 'limited' : 'ready';
}
export type SavingState = ReturnType<typeof savingState>;

// A temporary disconnect during startup or after returning from Settings is normal.
const graceMs = 7000;
export function useSaving(
  status: Status,
  count: number,
  check: () => void,
  success: string,
  active = true,
) {
  const [timedOut, expire] = useState(false);
  const [attempt, increase] = useState(0);
  const waiting = active && status.granted && !status.connected;
  const state = savingState(status, count, timedOut);
  const hadProblem = useRef(false);
  useEffect(() => {
    if (!waiting) {
      expire(false);
      return;
    }
    const poll = setInterval(check, 1200);
    const timeout = setTimeout(() => {
      clearInterval(poll);
      expire(true);
    }, graceMs);
    return () => {
      clearInterval(poll);
      clearTimeout(timeout);
    };
  }, [waiting, attempt, check]);
  useEffect(() => {
    if (state === 'checking') return;
    if (state === 'ready' && hadProblem.current)
      ToastAndroid.show(success, ToastAndroid.SHORT);
    hadProblem.current = state !== 'ready';
  }, [state, success]);

  function retry() {
    if (state !== 'stalled') return;
    expire(false);
    increase(value => value + 1);
    Native.reconnect().then(check, check);
  }
  return { state, retry } as const;
}

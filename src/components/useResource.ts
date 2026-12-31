import { useState, useEffect, useReducer, useCallback } from 'react';
import { Alert } from 'react-native';
import { useTheme } from './Theme';

export function useTask() {
  const { t } = useTheme();
  return useCallback(
    (task: () => Promise<unknown>) => {
      task().catch(() => Alert.alert(t.error));
    },
    [t.error],
  );
}
export function useResource<T>(load: () => Promise<T>, revision = 0) {
  const [value, setValue] = useState<T>();
  const [error, setError] = useState(false);
  const [attempt, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    let live = true;
    setError(false);
    load()
      .then(data => {
        if (live) setValue(data);
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [load, attempt, revision]);
  return { value, error, refresh };
}

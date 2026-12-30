import React, { createContext, useContext, useState } from 'react';
import { useTheme } from '../../components/ui';
import type { Status } from '../../native/NativeArchive';
import { savingCopy } from './copy';
import { SavingSheet } from './SavingSheet';
import { useSaving, SavingState } from './useSaving';

type Controls = { state: SavingState; open: () => void; choose: () => void };
const Context = createContext<Controls | undefined>(undefined);
export const useSavingControls = () => useContext(Context);

type Props = React.PropsWithChildren<{
  active: boolean;
  status: Status;
  count: number;
  check: () => void;
  choose: () => void;
}>;

export function SavingProvider({
  status,
  count,
  check,
  choose,
  active,
  children,
}: Props) {
  const { rtl } = useTheme();
  const { state, retry } = useSaving(
    status,
    count,
    check,
    savingCopy(rtl).restored,
    active,
  );
  const [visible, show] = useState(false);
  const close = () => show(false);
  return (
    <Context.Provider value={{ state, choose, open: () => show(true) }}>
      {children}
      {visible && (
        <SavingSheet
          state={state}
          backgroundRestricted={status.backgroundRestricted}
          count={count}
          lastSaved={status.lastSaved}
          close={close}
          retry={retry}
          choose={() => {
            close();
            choose();
          }}
        />
      )}
    </Context.Provider>
  );
}

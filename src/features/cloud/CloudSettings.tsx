import React, { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import {
  Action,
  Busy,
  Card,
  Failure,
  Label,
  s,
  useResource,
  useTheme,
} from '../../components/ui';
import Cloud, { CloudStatus } from '../../native/NativeCloud';
import { copy } from './copy';
import { PairForm } from './PairForm';

function Linked({
  state,
  refresh,
}: {
  state: CloudStatus;
  refresh: () => void;
}) {
  const { rtl, t, locale } = useTheme();
  const c = copy(rtl);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = setInterval(refresh, 10000);
    return () => clearInterval(timer);
  }, [refresh]);
  async function run(action: () => Promise<boolean>) {
    setBusy(true);
    try {
      await action();
      refresh();
    } catch {
      Alert.alert(t.error);
    } finally {
      setBusy(false);
    }
  }
  const revoked = state.problem === 'revoked';
  return (
    <>
      <Label selectable>{state.origin}</Label>
      <Label muted>
        {c.phone} #{state.device} · {c.pending} {state.pending}
      </Label>
      <Label muted>
        {state.synced
          ? c.synced + ' · ' + new Date(state.synced).toLocaleString(locale)
          : c.waiting}
      </Label>
      {state.inbox && (
        <Label muted style={s.caption}>
          {c.full}
        </Label>
      )}
      {state.problem ? (
        <Label accessibilityRole="alert">
          {revoked ? c.revoked : c.offline}
        </Label>
      ) : null}
      {!revoked && (
        <Action
          label={busy ? t.loading : c.sync}
          disabled={busy}
          kind="solid"
          onPress={() => run(() => Cloud.sync())}
        />
      )}
      <Action
        label={c.disconnect}
        disabled={busy}
        onPress={() =>
          Alert.alert(c.disconnect, c.confirm, [
            { text: t.cancel, style: 'cancel' },
            {
              text: c.disconnect,
              onPress: () => run(() => Cloud.disconnect()),
            },
          ])
        }
      />
    </>
  );
}

export function CloudSettings() {
  const c = copy(useTheme().rtl);
  const state = useResource(useCallback(() => Cloud.state(), []));
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  function content() {
    if (state.error) return <Failure retry={state.refresh} />;
    if (!state.value) return <Busy />;
    if (state.value.origin)
      return <Linked state={state.value} refresh={state.refresh} />;
    if (open)
      return (
        <PairForm
          close={close}
          finish={() => {
            close();
            state.refresh();
          }}
        />
      );
    return (
      <>
        <Label muted>{c.off}</Label>
        <Action label={c.connect} onPress={() => setOpen(true)} />
      </>
    );
  }
  return (
    <Card>
      <Label style={s.heading}>{c.title}</Label>
      {content()}
    </Card>
  );
}

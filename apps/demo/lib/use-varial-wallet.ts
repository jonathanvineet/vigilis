"use client";

import { useEffect, useRef, useState } from "react";
import {
  connectWallet,
  disconnectWallet,
  errorMessage,
  inspectWallet,
  type WalletState,
} from "./varial";

export function useVarialWallet() {
  const [wallet, setWallet] = useState<WalletState>({ status: "checking" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const actionPending = useRef(false);
  const revision = useRef(0);

  useEffect(() => {
    let stopped = false;
    let checking = false;
    async function refresh() {
      if (
        checking ||
        actionPending.current ||
        document.visibilityState === "hidden"
      )
        return;
      checking = true;
      const currentRevision = revision.current;
      try {
        const result = await inspectWallet();
        if (!stopped && revision.current === currentRevision) setWallet(result);
      } catch (cause) {
        if (!stopped && revision.current === currentRevision) {
          setWallet({ status: "error", message: errorMessage(cause) });
        }
      } finally {
        checking = false;
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 4000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  async function run(action: () => Promise<WalletState>) {
    if (actionPending.current) return;
    actionPending.current = true;
    revision.current++;
    setBusy(true);
    setError(null);
    try {
      setWallet(await action());
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      actionPending.current = false;
      setBusy(false);
    }
  }

  return {
    wallet,
    busy,
    error,
    connect: () => run(connectWallet),
    disconnect: () => run(disconnectWallet),
    refresh: () => run(inspectWallet),
  };
}

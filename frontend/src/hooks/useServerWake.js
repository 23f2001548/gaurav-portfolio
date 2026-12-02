import { useCallback, useEffect, useState } from "react";
import { health } from "../api.js";

// Cold-start policy. A free-tier instance asleep for hours takes ~50s to wake.
export const NOTICE_DELAY_MS = 2_000; // say nothing for a warm server; explain after this
export const PROBE_TIMEOUT_MS = 8_000; // one probe's patience
export const PROBE_INTERVAL_MS = 3_000; // gap after a failed probe
export const BUDGET_MS = 90_000; // total wait before calling the server down

/**
 * Probes /health until it answers or the budget is spent.
 * phase: "checking" (first 2s, silent) | "waking" (notice) | "up" | "down".
 * Aborts the probe in flight and stops the loop on unmount or retry.
 */
export function useServerWake() {
  const [phase, setPhase] = useState("checking");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const started = Date.now();
    let probeTimer;
    setPhase("checking");
    const noticeTimer = setTimeout(() => setPhase((p) => (p === "checking" ? "waking" : p)), NOTICE_DELAY_MS);

    const probe = async () => {
      const ok = await health({ timeoutMs: PROBE_TIMEOUT_MS, signal: controller.signal });
      if (controller.signal.aborted) return;
      if (ok) {
        clearTimeout(noticeTimer);
        setPhase("up");
      } else if (Date.now() - started >= BUDGET_MS) {
        clearTimeout(noticeTimer);
        setPhase("down");
      } else {
        probeTimer = setTimeout(probe, PROBE_INTERVAL_MS);
      }
    };
    probe();

    return () => {
      controller.abort();
      clearTimeout(probeTimer);
      clearTimeout(noticeTimer);
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return { phase, retry };
}

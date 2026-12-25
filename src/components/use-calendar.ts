import { useCallback, useEffect, useRef, useState } from "react";
import type { ErrorCode } from "@/calendar/errors";
import type { CalendarSnapshot } from "@/calendar/types";
import { api, errorCodeOf } from "./api";

const REFRESH_INTERVAL_MS = 15_000;

type CalendarStatus = "loading" | "unavailable" | "signedOut" | "ready";

export interface CalendarState {
  status: CalendarStatus;
  snapshot: CalendarSnapshot | null;
  /** Why the last action failed. A failed background refresh is not reported, the next one follows soon. */
  error: ErrorCode | null;
  isBusy: boolean;
  /** Runs an action and reloads the calendar afterwards. Resolves to false if the action failed. */
  perform(action: () => Promise<unknown>): Promise<boolean>;
  dismissError(): void;
}

export function useCalendar(): CalendarState {
  const [status, setStatus] = useState<CalendarStatus>("loading");
  const [snapshot, setSnapshot] = useState<CalendarSnapshot | null>(null);
  const [error, setError] = useState<ErrorCode | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const latestRequest = useRef(0);

  const refresh = useCallback(async () => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    try {
      const loaded = await api.loadCalendar();
      if (request !== latestRequest.current) return;
      setSnapshot(loaded);
      setStatus("ready");
    } catch (reason) {
      if (request !== latestRequest.current) return;
      if (errorCodeOf(reason) === "loginRequired") {
        setSnapshot(null);
        setStatus("signedOut");
      } else {
        setStatus((current) => (current === "loading" ? "unavailable" : current));
      }
    }
  }, []);

  const perform = useCallback(
    async (action: () => Promise<unknown>) => {
      setIsBusy(true);
      setError(null);
      try {
        await action();
        return true;
      } catch (reason) {
        setError(errorCodeOf(reason));
        return false;
      } finally {
        await refresh();
        setIsBusy(false);
      }
    },
    [refresh],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (status === "signedOut") return;
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = window.setInterval(refreshIfVisible, REFRESH_INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [status, refresh]);

  return { status, snapshot, error, isBusy, perform, dismissError: () => setError(null) };
}

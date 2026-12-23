import { useCallback, useEffect, useState } from "react";
import { getStatus, reloadDocs, type Status } from "./api";

/** The state of the index, asked again every second until the docs are indexed. */
export function useStatus() {
  const [status, setStatus] = useState<Status | null>(null);
  const [unreachable, setUnreachable] = useState(false);

  const check = useCallback(async () => {
    try {
      setStatus(await getStatus());
      setUnreachable(false);
    } catch {
      setUnreachable(true);
    }
  }, []);

  const settled = !unreachable && (status?.state === "ready" || status?.state === "error");
  useEffect(() => {
    if (settled) return;
    check();
    const timer = setInterval(check, 1000);
    return () => clearInterval(timer);
  }, [settled, check]);

  async function reload() {
    await reloadDocs().catch(() => setUnreachable(true));
    setStatus((old) => old && { ...old, state: "indexing" });
  }

  return { status, unreachable, reload };
}

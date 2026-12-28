import { useCallback, useRef } from "react";
import useSWR from "swr";
import { fetchLatest, nextFetch } from "./latest";
import type { Snapshot } from "./report";

export function useSnapshot(initial: Snapshot): { snapshot: Snapshot; stale: boolean } {
  const last = useRef(initial);

  async function refresh() {
    try {
      const fresh = await fetchLatest(initial.build);
      if (fresh === "reload") location.reload();
      else last.current = fresh;
      return { snapshot: last.current, stale: false };
    } catch {
      return { snapshot: last.current, stale: true };
    }
  }

  const refreshInterval = useCallback(
    (shown?: { snapshot: Snapshot; stale: boolean }) =>
      nextFetch(shown?.snapshot ?? initial, shown?.stale ?? false),
    [initial],
  );

  const { data } = useSWR("/latest", refresh, {
    fallbackData: { snapshot: initial, stale: false },
    revalidateOnMount: false,
    refreshInterval,
    isOnline: () => true,
  });
  return data;
}

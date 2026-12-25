import { useRef } from "react";
import useSWR from "swr";
import { fetchLatest } from "./latest";
import type { Snapshot } from "./report";

const EVERY = 60 * 1000;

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

  const { data } = useSWR("/latest", refresh, {
    fallbackData: { snapshot: initial, stale: false },
    revalidateOnMount: false,
    refreshInterval: EVERY,
    isOnline: () => true,
  });
  return data;
}

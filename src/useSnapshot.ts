import useSWR from "swr";
import { fetchLatest } from "./latest";
import type { Snapshot } from "./report";

const EVERY = 60 * 1000;

export function useSnapshot(initial: Snapshot): { snapshot: Snapshot; stale: boolean } {
  const { data, error } = useSWR("/latest", () => fetchLatest(initial.build), {
    fallbackData: initial,
    revalidateOnMount: false,
    refreshInterval: EVERY,
    onSuccess: (fresh) => {
      if (fresh === "reload") location.reload();
    },
  });
  return { snapshot: data === "reload" ? initial : data, stale: Boolean(error) };
}

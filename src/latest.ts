import type { Snapshot } from "./report";

const TIMEOUT = 30 * 1000;
const EVERY = 30 * 1000;
const SLOW = 60 * 1000;
const MARGIN = 3 * 1000;
const RETRY = 10 * 1000;

export function nextFetch({ now, entry }: Snapshot, stale: boolean): number {
  if (stale || !entry) return SLOW;
  const age = Math.max(0, now - entry.receivedAt);
  if (age >= 2 * SLOW) return SLOW;
  return Math.max(EVERY + MARGIN - age, RETRY);
}

export async function fetchLatest(build: string): Promise<Snapshot | "reload"> {
  const res = await fetch("/latest", {
    redirect: "manual",
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (res.type === "opaqueredirect" || res.status === 401 || res.status === 403) return "reload";
  if (!res.ok) throw new Error(`/latest: ${res.status}`);
  const fresh = await res.json<Snapshot>();
  return fresh.build === build ? fresh : "reload";
}

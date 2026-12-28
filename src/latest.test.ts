import { afterEach, expect, test, vi } from "vitest";
import { fetchLatest, nextFetch } from "./latest";
import { parseReport } from "./report";

const SNAPSHOT = { build: "a", now: 1, entry: null };

const answer = (res: unknown) => vi.stubGlobal("fetch", async () => res);

afterEach(() => {
  vi.unstubAllGlobals();
});

test("同じ画面のままなら、新しい状態を返す", async () => {
  answer(Response.json(SNAPSHOT));
  expect(await fetchLatest("a")).toEqual(SNAPSHOT);
});

test("画面が新しくなったか、Access の期限が切れたら、読み直す", async () => {
  for (const res of [
    Response.json({ ...SNAPSHOT, build: "b" }),
    { type: "opaqueredirect", status: 0 },
    new Response(null, { status: 401 }),
    new Response(null, { status: 403 }),
  ]) {
    answer(res);
    expect(await fetchLatest("a")).toBe("reload");
  }
});

test("取り直せなければ失敗にする", async () => {
  answer(new Response(null, { status: 500 }));
  await expect(fetchLatest("a")).rejects.toThrow("500");
});

test("次の報告が届く直後に取りに行き、遅れていれば短い間隔で確かめる", () => {
  const report = parseReport('{"state":"up"}');
  if (!report) throw new Error("no report");
  const after = (age: number) =>
    nextFetch(
      { build: "a", now: 1_000_000, entry: { receivedAt: 1_000_000 - age, report } },
      false,
    );
  expect(after(0)).toBe(33_000);
  expect(after(20_000)).toBe(13_000);
  expect(after(33_000)).toBe(10_000);
  expect(after(119_000)).toBe(10_000);
  expect(after(-5_000)).toBe(33_000);
});

test("報告が途切れているか、取り直せないか、まだ届いていなければ、1 分ごとに確かめる", () => {
  const report = parseReport('{"state":"up"}');
  if (!report) throw new Error("no report");
  const entry = { receivedAt: 0, report };
  expect(nextFetch({ build: "a", now: 120_000, entry }, false)).toBe(60_000);
  expect(nextFetch({ build: "a", now: 30_000, entry }, true)).toBe(60_000);
  expect(nextFetch({ build: "a", now: 0, entry: null }, false)).toBe(60_000);
});

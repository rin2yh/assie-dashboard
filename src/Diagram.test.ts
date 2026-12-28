import { expect, test } from "vitest";
import { heightOf, summary, toEdges, toNodes } from "./Diagram";
import { describe, processes } from "./processes";
import type { Health, State, Work } from "./report";

const HEALTH: Health = {
  version: "v0.8.0",
  supervisorVersion: "v0.7.4",
  startedAt: "",
  deploy: null,
  running: 0,
  waiting: 0,
  permissions: 0,
  unanswered: 0,
  works: [],
};

const edges = (deploy?: string, state: State = "up", reported = true) => {
  const health = {
    ...HEALTH,
    deploy: deploy ? { state: deploy, version: "v0.9.0", at: "" } : null,
  };
  return toEdges(processes(health, state, reported)).map(
    ({ source, target, data }) =>
      `${source}>${target} ${data?.look.tone}${data?.look.flows ? " live" : ""}`,
  );
};

test("つながりの線に、先のプロセスの状態を出す", () => {
  const up = ["watch>parent good live", "parent>worker v0.8.0 good live"];
  expect(edges()).toEqual(up);
  expect(edges("preparing")).toEqual([...up, "parent>worker v0.9.0 warn live"]);
  expect(edges("waiting")).toEqual([...up, "parent>worker v0.9.0 info live"]);
  expect(edges("failed")).toEqual([...up, "parent>worker v0.9.0 bad"]);
  expect(edges("waiting", "silent")).toEqual([
    "watch>parent warn",
    "parent>worker v0.8.0 warn",
    "parent>worker v0.9.0 quiet",
  ]);
  expect(edges("waiting", "down")).toEqual([
    "watch>parent bad",
    "parent>worker v0.8.0 bad",
    "parent>worker v0.9.0 quiet",
  ]);
  expect(edges("waiting", "up", false)).toEqual([
    "watch>parent quiet",
    "parent>worker v0.8.0 quiet",
    "parent>worker v0.9.0 quiet",
  ]);
});

test("見張りの線にだけ、矢印を付けない", () => {
  const arrows = toEdges(processes(HEALTH, "up", true)).map((e) => Boolean(e.markerEnd));
  expect(arrows).toEqual([false, true]);
});

const links = (health: Partial<Health>, state: State = "up", reported = true) =>
  toEdges(processes({ ...HEALTH, ...health }, state, reported))
    .slice(2)
    .map(({ source, target }) => `${source}>${target}`);

test("順番待ちは 1 つの列にし、そこから claude へ分ける", () => {
  const both = { running: 2, waiting: 2 };
  expect(links(both)).toEqual(["worker v0.8.0>queue", "queue>claude 1", "queue>claude 2"]);
  expect(links({ waiting: 2 })).toEqual(["worker v0.8.0>queue"]);
  expect(links({ running: 2 })).toEqual(["worker v0.8.0>claude 1", "worker v0.8.0>claude 2"]);
  expect(links(both, "silent")).toEqual([]);
  expect(links(both, "down")).toEqual([]);
  expect(links(both, "up", false)).toEqual([]);
});

const drawn = (health: Partial<Health>, state: State = "up", reported = true) =>
  processes({ ...HEALTH, ...health }, state, reported);
const work = (health: Partial<Health>, state?: State, reported?: boolean) =>
  drawn(health, state, reported)
    .slice(2)
    .map(({ name, look }) => [name, look.label].filter(Boolean).join(" "));

test("作業の一覧がなければ、動いている claude の数だけ丸を並べ、許可待ちのものを分ける", () => {
  const deploy = { state: "waiting", version: "v0.9.0", at: "" };
  expect(work({})).toEqual(["ワーカー 動作中"]);
  expect(work({ running: 2 })).toEqual(["ワーカー 動作中", "claude", "claude"]);
  expect(work({ running: 2, permissions: 1 })).toEqual([
    "ワーカー 動作中",
    "claude 許可待ち",
    "claude",
  ]);
  expect(work({ running: 1, permissions: 2 })).toEqual(["ワーカー 動作中", "claude 許可待ち"]);
  expect(work({ permissions: 1 })).toEqual(["ワーカー 動作中", "claude 許可待ち"]);
  expect(work({ running: 5 })).toEqual(["ワーカー 動作中", "claude", "claude", "claude +2"]);
  expect(work({ running: 1, deploy })).toEqual([
    "旧ワーカー 動作中",
    "claude",
    "新ワーカー 切り替え待ち",
  ]);
});

const doing = (kind: string, rest: Partial<Work> = {}): Work => ({
  kind,
  name: "",
  item: 0,
  startedAt: "",
  asking: false,
  ...rest,
});

const circles = (health: Partial<Health>) =>
  drawn(health).filter(({ id }) => id.startsWith("claude"));
const height = (health: Partial<Health>) => heightOf(drawn(health));
const texts = (health: Partial<Health>) => circles(health).map(summary);

test("同じ種類の作業を 1 つの丸にまとめ、2 件以上なら件数を付ける", () => {
  const works = [
    doing("routine", { name: "メール" }),
    doing("channel", { name: "core" }),
    doing("routine", { name: "集計" }),
  ];
  const all = { running: 3, works };
  expect(circles(all).map(({ name, count }) => [name, count])).toEqual([
    ["ルーティン", 2],
    ["チャンネル", undefined],
  ]);
  expect(texts(all)).toEqual(["ルーティン 2 件", "#core の依頼"]);
  expect(work(all, "silent")).toEqual(["ワーカー 応答なし"]);
});

test("許可待ちが混ざる種類は、許可待ちの丸にして先に並べる", () => {
  const works = [
    doing("dm"),
    doing("routine"),
    doing("item", { item: 83, asking: true }),
    doing("routine", { asking: true }),
    doing("routine"),
  ];
  const all = { running: 5, permissions: 2, works };
  expect(work(all).slice(1)).toEqual(["承認の実行 許可待ち", "ルーティン 許可待ち", "DM"]);
  expect(texts(all)).toEqual([
    "承認の実行 #83 許可待ち",
    "ルーティン 3 件 許可待ち 1 件",
    "DM の会話",
  ]);
});

test("知らない種類と、一覧に載らない残りの件数は、そのほかにまとめる", () => {
  const works = [doing("new"), doing("dm"), doing("newer")];
  expect(texts({ running: 6, works })).toEqual(["そのほか 5 件", "DM の会話"]);
  expect(texts({ running: 2, works: [doing("dm")] })).toEqual(["DM の会話", "そのほかの作業"]);
});

test("種類が多いときだけ図を高くし、丸の間隔は詰めない", () => {
  const works = ["dm", "channel", "routine", "item", "new"].map((kind) => doing(kind));
  const deploy = { state: "waiting", version: "v0.9.0", at: "" };
  for (const rest of [{ deploy: null }, { deploy }]) {
    expect(circles({ running: 5, works, ...rest }).map(({ y }) => y)).toEqual([
      28, 112, 196, 280, 364,
    ]);
    expect(height({ running: 5, works, ...rest })).toBe(424);
    expect(height({ running: 3, works: works.slice(0, 3), ...rest })).toBe(256);
  }
});

test("一覧のどの作業も許可待ちでないのに件数があれば、名前のない許可待ちを先頭に足す", () => {
  const works = [doing("dm")];
  expect(work({ running: 1, permissions: 1, works }).slice(1)).toEqual(["そのほか 許可待ち", "DM"]);
  const twice = [doing("dm"), doing("item", { asking: true })];
  expect(work({ running: 2, permissions: 2, works: twice }).slice(1)).toEqual([
    "承認の実行 許可待ち",
    "DM",
  ]);
});

test("作業の名前や番号が分からなければ、種類だけを出す", () => {
  const names = ["dm", "channel", "routine", "item", "new"].map((kind) => describe(doing(kind)));
  expect(names).toEqual([
    "DM の会話",
    "チャンネルの依頼",
    "ルーティン",
    "承認の実行",
    "そのほかの作業",
  ]);
});

test("応答や報告がなければ claude を出さず、返事待ちでは状態を変えない", () => {
  const all = { running: 1, permissions: 1, unanswered: 5 };
  expect(work(all)).toEqual(["ワーカー 動作中", "claude 許可待ち"]);
  expect(work(all, "silent")).toEqual(["ワーカー 応答なし"]);
  expect(work(all, "down")).toEqual(["ワーカー 停止中"]);
  expect(work(all, "up", false)).toEqual(["ワーカー 不明"]);
});

const ids = (version: string, next?: string) => {
  const deploy = next === undefined ? null : { state: "waiting", version: next, at: "" };
  const list = processes({ ...HEALTH, version, deploy }, "up", true);
  const found = toNodes(list).map(({ id }) => id);
  for (const { source, target } of toEdges(list)) {
    expect(found).toContain(source);
    expect(found).toContain(target);
  }
  return found.filter((id) => id.startsWith("worker"));
};

test("新ワーカーがワーカーになっても、同じ丸のまま動く", () => {
  expect(ids("v0.8.0", "v0.9.0")).toEqual(["worker v0.8.0", "worker v0.9.0"]);
  expect(ids("v0.9.0")).toEqual(["worker v0.9.0"]);
});

test("新旧のバージョンが同じでも、別の丸にする", () => {
  expect(ids("v0.8.0", "v0.8.0")).toEqual(["worker v0.8.0", "worker v0.8.0 next"]);
  expect(ids("", "")).toEqual(["worker ", "worker  next"]);
});

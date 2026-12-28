import { expect, test } from "vitest";
import { toEdges, toNodes } from "./Diagram";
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

const work = (health: Partial<Health>, state: State = "up", reported = true) =>
  processes({ ...HEALTH, ...health }, state, reported)
    .slice(2)
    .map(({ name, look }) => [name, look.label].filter(Boolean).join(" "));

test("動いている claude の数だけ丸を並べ、許可待ちのものを分ける", () => {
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

test("作業が届けば、丸に種類の名前を出し、許可待ちのものを先に並べる", () => {
  const works = [
    doing("routine", { name: "メール" }),
    doing("item", { item: 83, asking: true }),
    doing("channel", { name: "core" }),
    doing("dm"),
    doing("new"),
  ];
  const all = { running: 5, permissions: 1, works };
  expect(work(all).slice(1)).toEqual(["承認の実行 許可待ち", "ルーティン", "チャンネル +2"]);
  const part = { ...all, permissions: 0, works: works.slice(3) };
  expect(work(part).slice(1)).toEqual(["DM", "claude", "claude +2"]);
  const titles = processes({ ...HEALTH, ...all }, "up", true).map(({ title }) => title);
  expect(titles.slice(3)).toEqual([
    "承認の実行 #83",
    "ルーティン「メール」",
    "#core の依頼 ほか 2 件",
  ]);
  expect(work(all, "silent")).toEqual(["ワーカー 応答なし"]);
});

test("一覧のどの作業も許可待ちでないのに件数があれば、名前のない許可待ちを先頭に足す", () => {
  const works = [doing("dm")];
  expect(work({ running: 1, permissions: 1, works }).slice(1)).toEqual(["claude 許可待ち", "DM"]);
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

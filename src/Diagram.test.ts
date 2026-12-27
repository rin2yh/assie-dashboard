import { expect, test } from "vitest";
import { toEdges, toNodes } from "./Diagram";
import { processes } from "./processes";
import type { Health, State } from "./report";

const HEALTH: Health = {
  version: "v0.8.0",
  supervisorVersion: "v0.7.4",
  startedAt: "",
  deploy: null,
  running: 0,
  waiting: 0,
  permissions: 0,
  questions: 0,
  items: 0,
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

const waiting = (health: Partial<Health>, state: State = "up", reported = true) =>
  processes({ ...HEALTH, waiting: 2, ...health }, state, reported)
    .filter((p) => p.waiting)
    .map((p) => `${p.name} ${p.waiting}`);

test("順番待ちの件数は、動作中のワーカーにだけ出す", () => {
  const deploy = { state: "waiting", version: "v0.9.0", at: "" };
  expect(waiting({})).toEqual(["ワーカー 2"]);
  expect(waiting({ deploy })).toEqual(["旧ワーカー 2"]);
  expect(waiting({ waiting: 0 })).toEqual([]);
  expect(waiting({}, "silent")).toEqual([]);
  expect(waiting({}, "down")).toEqual([]);
  expect(waiting({}, "up", false)).toEqual([]);
});

test("見張りの線には、矢印を付けない", () => {
  const arrows = toEdges(processes(HEALTH, "up", true)).map((e) => [
    e.source,
    Boolean(e.markerEnd),
  ]);
  expect(arrows).toEqual([
    ["watch", false],
    ["parent", true],
  ]);
});

const worker = (health: Partial<Health>, state: State = "up", reported = true) =>
  processes({ ...HEALTH, ...health }, state, reported)
    .slice(2)
    .map(({ name, look, todo }) => [name, look.label, todo].filter(Boolean).join(" "));

test("許可待ち・質問・未対応を、動作中のワーカーに分けて出す", () => {
  const deploy = { state: "waiting", version: "v0.9.0", at: "" };
  const all = { permissions: 1, questions: 2, items: 3 };
  expect(worker({})).toEqual(["ワーカー 動作中"]);
  expect(worker({ questions: 2 })).toEqual(["ワーカー 動作中 質問 2"]);
  expect(worker({ items: 3 })).toEqual(["ワーカー 動作中 未対応 3"]);
  expect(worker({ permissions: 1 })).toEqual(["ワーカー 許可待ち 1"]);
  expect(worker(all)).toEqual(["ワーカー 許可待ち 1 質問 2・未対応 3"]);
  expect(worker({ ...all, deploy })).toEqual([
    "旧ワーカー 許可待ち 1 質問 2・未対応 3",
    "新ワーカー 切り替え待ち",
  ]);
  expect(worker(all, "silent")).toEqual(["ワーカー 応答なし"]);
  expect(worker(all, "down")).toEqual(["ワーカー 停止中"]);
  expect(worker(all, "up", false)).toEqual(["ワーカー 不明"]);
});

const ids = (version: string, next?: string) => {
  const deploy = next === undefined ? null : { state: "waiting", version: next, at: "" };
  const list = processes({ ...HEALTH, version, deploy }, "up", true);
  const found = toNodes(list).map(({ id }) => id);
  for (const { source, target } of toEdges(list)) {
    expect(found).toContain(source);
    expect(found).toContain(target);
  }
  return found.slice(2);
};

test("新ワーカーがワーカーになっても、同じ丸のまま動く", () => {
  expect(ids("v0.8.0", "v0.9.0")).toEqual(["worker v0.8.0", "worker v0.9.0"]);
  expect(ids("v0.9.0")).toEqual(["worker v0.9.0"]);
});

test("新旧のバージョンが同じでも、別の丸にする", () => {
  expect(ids("v0.8.0", "v0.8.0")).toEqual(["worker v0.8.0", "worker v0.8.0 next"]);
  expect(ids("", "")).toEqual(["worker ", "worker  next"]);
});

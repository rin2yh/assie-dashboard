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
  unanswered: 0,
  permissions: 0,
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

const asking = (health: Partial<Health>, state: State = "up", reported = true) =>
  processes({ ...HEALTH, ...health }, state, reported)
    .filter((p) => p.look.label === "許可待ち")
    .map((p) => p.name);

test("許可の返事を待っている間は、動作中のワーカーを許可待ちにする", () => {
  const deploy = { state: "waiting", version: "v0.9.0", at: "" };
  expect(asking({})).toEqual([]);
  expect(asking({ unanswered: 3 })).toEqual([]);
  expect(asking({ permissions: 1 })).toEqual(["ワーカー"]);
  expect(asking({ permissions: 1, deploy })).toEqual(["旧ワーカー"]);
  expect(asking({ permissions: 1 }, "silent")).toEqual([]);
  expect(asking({ permissions: 1 }, "down")).toEqual([]);
  expect(asking({ permissions: 1 }, "up", false)).toEqual([]);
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

import { expect, test } from "vitest";
import { toEdges, toNodes } from "../src/Diagram";
import { processes } from "../src/processes";
import type { Health, State } from "../src/report";

const HEALTH: Health = {
  version: "v0.8.0",
  supervisorVersion: "v0.7.4",
  startedAt: "",
  deploy: null,
  running: 0,
  waiting: 0,
  unanswered: 0,
};

const edges = (deploy?: string, state: State = "up", reported = true) => {
  const health = {
    ...HEALTH,
    deploy: deploy ? { state: deploy, version: "v0.9.0", at: "" } : null,
  };
  return toEdges(processes(health, state, reported)).map(
    ({ source, target, className, animated }) =>
      `${source}>${target} ${className}${animated ? " live" : ""}`,
  );
};

test("つながりの線に、先のプロセスの状態を出す", () => {
  const up = ["watch>parent good live", "parent>worker good live"];
  expect(edges()).toEqual(up);
  expect(edges("preparing")).toEqual([...up, "parent>next warn live"]);
  expect(edges("waiting")).toEqual([...up, "parent>next info live"]);
  expect(edges("failed")).toEqual([...up, "parent>next bad"]);
  expect(edges("waiting", "silent")).toEqual([
    "watch>parent warn",
    "parent>worker warn",
    "parent>next quiet",
  ]);
  expect(edges("waiting", "down")).toEqual([
    "watch>parent bad",
    "parent>worker bad",
    "parent>next quiet",
  ]);
  expect(edges("waiting", "up", false)).toEqual([
    "watch>parent quiet",
    "parent>worker quiet",
    "parent>next quiet",
  ]);
});

test("線の両端は、必ず図の中のプロセスになる", () => {
  const list = processes(
    { ...HEALTH, deploy: { state: "waiting", version: "", at: "" } },
    "up",
    true,
  );
  const ids = toNodes(list).map(({ id }) => id);
  expect(ids).toEqual(["watch", "parent", "worker", "next"]);
  for (const { source, target } of toEdges(list)) {
    expect(ids).toContain(source);
    expect(ids).toContain(target);
  }
});

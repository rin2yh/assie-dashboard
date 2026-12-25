import { expect, test } from "vitest";
import { arrange } from "../src/graph/arrange";
import { type Cast, open, recast } from "../src/graph/cast";
import { edgePaths } from "../src/graph/Graph";
import type { Deploy, Health } from "../src/report";

function parts(version: string, next?: string) {
  const deploy: Deploy | null = next ? { state: "waiting", version: next, at: "" } : null;
  const health: Health = {
    version,
    supervisorVersion: "v0.7.4",
    startedAt: "",
    deploy,
    running: 0,
    waiting: 0,
    unanswered: 0,
  };
  return arrange(health, "up", true);
}

const workers = (cast: Cast) =>
  cast.parts
    .filter(({ role }) => role === "worker" || role === "next")
    .map(({ role, name, version }) => `${cast.ids.get(role)} ${name} ${version}`);

const during = recast(open(parts("v0.8.0")), parts("v0.8.0", "v0.9.0"));

test("矢じりは形を保ったまま、線の先に付く", () => {
  const from = { x: 183, y: 92 };
  expect(edgePaths(from, { x: 233, y: 150 }).tip).toBe("M228 145L234 150L228 155");
  expect(edgePaths(from, from).tip).toBe("M178 87L184 92L178 97");
});

test("デプロイが始まると、新ワーカーが加わる", () => {
  expect(workers(during)).toEqual(["2 旧ワーカー v0.8.0", "3 新ワーカー v0.9.0"]);
});

test("新ワーカーがワーカーになったら、同じ丸のまま引き継ぐ", () => {
  expect(workers(recast(during, parts("v0.9.0")))).toEqual(["3 ワーカー v0.9.0"]);
});

test("取りやめたら、元のワーカーが残る", () => {
  expect(workers(recast(during, parts("v0.8.0")))).toEqual(["2 ワーカー v0.8.0"]);
});

test("新ワーカーを見ないままバージョンが変わったら、引き継いだとはみなさない", () => {
  expect(workers(recast(open(parts("v0.8.0")), parts("v0.9.0")))).toEqual(["2 ワーカー v0.9.0"]);
});

test("取りやめのあとに次のデプロイが来たら、別の丸として加わる", () => {
  const cancelled = recast(during, parts("v0.8.0"));
  expect(workers(recast(cancelled, parts("v0.8.0", "v0.9.1")))).toEqual([
    "2 旧ワーカー v0.8.0",
    "4 新ワーカー v0.9.1",
  ]);
});

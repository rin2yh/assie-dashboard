import { expect, test } from "vitest";
import { parseReport } from "./report";

const parse = (report: object) => parseReport(JSON.stringify({ state: "up", ...report }));

test("足りない項目や形の違う項目は、空の値で補う", () => {
  expect(parse({})).toEqual({ state: "up", lastAlive: "", health: null, errors: [] });
  expect(parse({ last_alive: 1, health: "x", errors: {} })).toEqual(parse({}));
  expect(parse({ health: { version: 1, deploy: {}, running: -1, waiting: 1.5 } })?.health).toEqual({
    version: "",
    supervisorVersion: "",
    startedAt: "",
    deploy: { state: "", version: "", at: "" },
    running: 0,
    waiting: 0,
    permissions: 0,
    unanswered: 0,
    works: [],
  });
  expect(parse({ errors: [null, { kind: "a" }] })?.errors).toEqual([
    { at: "", kind: "", status: "unchecked" },
    { at: "", kind: "a", status: "unchecked" },
  ]);
});

test("エラーの状態は、届かないか知らない値なら未確認にする", () => {
  const statuses = ["unchecked", "investigating", "fixing", "resolved", "new", 1, undefined];
  const errors = statuses.map((status) => ({ at: "t", kind: "a", status }));
  expect(parse({ errors })?.errors.map((e) => e.status)).toEqual([
    "unchecked",
    "investigating",
    "fixing",
    "resolved",
    "unchecked",
    "unchecked",
    "unchecked",
  ]);
});

const works = (list: unknown) => parse({ health: { works: list } })?.health?.works;

test("作業は形の違う項目を空の値で補い、はじめの 20 件だけを残す", () => {
  const empty = { kind: "", name: "", item: 0, startedAt: "", asking: false };
  expect(works({})).toEqual([]);
  expect(works([null, { kind: 1, item: -1, asking: "yes" }])).toEqual([empty, empty]);
  const sent = { kind: "item", name: "x".repeat(101), item: 83, started_at: "t", asking: true };
  const kept = works(Array.from({ length: 21 }, () => ({ ...sent, title: "秘密" })));
  expect(kept).toHaveLength(20);
  expect(kept?.[0]).toEqual({
    kind: "item",
    name: "x".repeat(100),
    item: 83,
    startedAt: "t",
    asking: true,
  });
});

test("作業が 20 件より多くても、許可待ちのものは残す", () => {
  const list = Array.from({ length: 22 }, (_, i) => ({ item: i + 1, asking: i === 21 }));
  const kept = works(list)?.map(({ item }) => item);
  expect(kept).toEqual([22, ...Array.from({ length: 19 }, (_, i) => i + 1)]);
});

test("質問と未対応の項目は、合わせて返事待ちに数える", () => {
  expect(parse({ health: { unanswered: 9, questions: 1, items: 2 } })?.health?.unanswered).toBe(3);
});

test("長い文字は 100 字で切り、エラーは最後の 20 件だけを残す", () => {
  expect(parse({ last_alive: "x".repeat(101) })?.lastAlive).toHaveLength(100);
  const errors = Array.from({ length: 21 }, (_, i) => ({ kind: `e${i}` }));
  const kept = parse({ errors })?.errors;
  expect(kept).toHaveLength(20);
  expect(kept?.[0]?.kind).toBe("e1");
});

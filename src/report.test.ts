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
  });
  expect(parse({ errors: [null, { kind: "a" }] })?.errors).toEqual([
    { at: "", kind: "" },
    { at: "", kind: "a" },
  ]);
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

import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { App } from "./App";
import { parseReport } from "./report";
import REPORT from "./report.json";
import "./style.css";

const NOW = Date.parse(REPORT.last_alive);
const MINUTE = 60 * 1000;
const SCHEME = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

const { health } = REPORT;
const deploy = (state: string) => ({ ...health, deploy: { ...health.deploy, state } });
const asking = { ...REPORT, health: { ...health, deploy: null }, errors: [] };
const [routine, execution, channel, dm] = health.works;
const calm = {
  ...asking,
  health: {
    ...asking.health,
    running: 1,
    permissions: 0,
    questions: 0,
    items: 0,
    works: [routine],
  },
};
const busy = {
  ...asking.health,
  running: 7,
  permissions: 2,
  works: [
    { ...routine, name: "スポンサーと登壇者からの問い合わせメールの確認と、返信の下書き" },
    execution,
    { ...channel, name: "2027-sponsor-and-speaker-relations-working-group" },
    { ...execution, item: 12345, asking: false, started_at: "2026-12-23T09:00:00+09:00" },
    { ...channel, name: "", asking: true },
    dm,
    { ...dm, kind: "new" },
  ],
};
const usual = {
  ...asking.health,
  running: 4,
  permissions: 0,
  works: [routine, { ...routine, name: "週報" }, { ...routine, name: "予定の確認" }, dm],
};
const old = { ...asking.health, running: 5, works: undefined };
const [resolved, fixing, investigating, unchecked] = REPORT.errors;
const errors = Array.from({ length: 20 }, (_, i) => ({ at: REPORT.last_alive, kind: `e${i + 1}` }));

test.for<[name: string, report: object | null, shown?: { silence?: number; stale?: boolean }]>([
  ["empty", null],
  ["no-health", { state: "up" }],
  ["calm", calm],
  ["asking", asking],
  ["usual", { ...asking, health: usual }],
  ["busy", { ...asking, health: busy }],
  ["busy-deploy", { ...REPORT, health: { ...busy, deploy: health.deploy } }],
  ["old", { ...asking, health: old }],
  ["preparing", { ...REPORT, health: deploy("preparing") }],
  ["waiting", REPORT],
  ["failed", { ...REPORT, health: deploy("failed") }],
  ["silent", { ...REPORT, state: "silent" }],
  ["down", { ...REPORT, state: "down" }],
  ["unknown", REPORT, { silence: 4 * MINUTE }],
  ["stale", calm, { stale: true }],
  ["errors", { ...calm, errors }],
  ["error-handled", { ...calm, errors: [resolved, fixing] }],
  [
    "error-unhandled",
    {
      ...calm,
      errors: [investigating, { ...unchecked, status: "new" }, { ...unchecked, status: undefined }],
    },
  ],
])("%s", async ([name, input, { silence = 0, stale = false } = {}]) => {
  document.documentElement.lang = "ja";
  const report = parseReport(JSON.stringify(input));
  const entry = report && { receivedAt: NOW - silence, report };
  await render(<App snapshot={{ build: "", now: NOW, entry }} stale={stale} />);
  await expect(document.body).toMatchScreenshot(`${name}-${SCHEME}`);
});

test("error-open", async () => {
  document.documentElement.lang = "ja";
  const kind = "長い名前のエラーでも、表では 1 行で省き、押すと全文を出す";
  const report = parseReport(
    JSON.stringify({
      ...calm,
      errors: [
        { ...resolved, kind },
        { ...fixing, kind },
      ],
    }),
  );
  if (!report) throw new Error("no report");
  const entry = { receivedAt: NOW, report };
  await render(<App snapshot={{ build: "", now: NOW, entry }} stale={false} />);
  document.querySelector<HTMLElement>("tbody tr")?.click();
  await expect(page.getByRole("dialog")).toMatchScreenshot(`error-open-${SCHEME}`);
});

test("works-open", async () => {
  document.documentElement.lang = "ja";
  const report = parseReport(
    JSON.stringify({ ...asking, health: { ...busy, running: 9, works: [...busy.works, dm] } }),
  );
  if (!report) throw new Error("no report");
  const entry = { receivedAt: NOW, report };
  await render(<App snapshot={{ build: "", now: NOW, entry }} stale={false} />);
  document.querySelector("summary")?.click();
  await expect.element(page.getByText("スクロールで続き")).toBeVisible();
  await expect(document.querySelector("details")).toMatchScreenshot(`works-open-${SCHEME}`);
});

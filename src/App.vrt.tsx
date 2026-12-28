import { expect, test } from "vitest";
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
const calm = { ...asking, health: { ...asking.health, permissions: 0, questions: 0, items: 0 } };
const errors = Array.from({ length: 20 }, (_, i) => ({ at: REPORT.last_alive, kind: `e${i + 1}` }));

test.for<[name: string, report: object | null, shown?: { silence?: number; stale?: boolean }]>([
  ["empty", null],
  ["no-health", { state: "up" }],
  ["calm", calm],
  ["asking", asking],
  ["busy", { ...asking, health: { ...asking.health, running: 5 } }],
  ["preparing", { ...REPORT, health: deploy("preparing") }],
  ["waiting", REPORT],
  ["failed", { ...REPORT, health: deploy("failed") }],
  ["silent", { ...REPORT, state: "silent" }],
  ["down", { ...REPORT, state: "down" }],
  ["unknown", REPORT, { silence: 4 * MINUTE }],
  ["stale", calm, { stale: true }],
  ["errors", { ...calm, errors }],
])("%s", async ([name, input, { silence = 0, stale = false } = {}]) => {
  document.documentElement.lang = "ja";
  const report = parseReport(JSON.stringify(input));
  const entry = report && { receivedAt: NOW - silence, report };
  await render(<App snapshot={{ build: "", now: NOW, entry }} stale={stale} />);
  await expect(document.body).toMatchScreenshot(`${name}-${SCHEME}`);
});

import { expect, test } from "vitest";
import { page as browser } from "vitest/browser";
import { render } from "vitest-browser-react";
import { App } from "./App";
import { body, page } from "./document";
import { parseReport } from "./report";
import REPORT from "./report.json";
import "./style.css";

const NOW = Date.parse("2026-12-24T12:00:00Z");
const MINUTE = 60 * 1000;
const SCHEME = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";

const { health } = REPORT;
const deploy = (state: string) => ({ ...health, deploy: { ...health.deploy, state } });
const calm = { ...REPORT, health: { ...health, deploy: null }, errors: [] };
const errors = Array.from({ length: 20 }, (_, i) => ({ at: REPORT.last_alive, kind: `e${i + 1}` }));

test.for<[name: string, report: object | null, shown?: { silence?: number; stale?: boolean }]>([
  ["empty", null],
  ["no-health", { state: "up" }],
  ["calm", calm],
  ["preparing", { ...REPORT, health: deploy("preparing") }],
  ["waiting", REPORT],
  ["failed", { ...REPORT, health: deploy("failed") }],
  ["silent", { ...REPORT, state: "silent" }],
  ["down", { ...REPORT, state: "down" }],
  ["unknown", REPORT, { silence: 4 * MINUTE }],
  ["stale", calm, { stale: true }],
  ["errors", { ...calm, errors }],
])("%s", async ([name, input, { silence = 0, stale = false } = {}]) => {
  document.documentElement.className = page;
  document.body.className = body;
  const report = input && parseReport(JSON.stringify(input));
  const entry = report && { receivedAt: NOW - silence, report };
  await render(<App snapshot={{ build: "", now: NOW, entry }} stale={stale} />);
  await expect(browser.elementLocator(document.body)).toMatchScreenshot(`${name}-${SCHEME}`);
});

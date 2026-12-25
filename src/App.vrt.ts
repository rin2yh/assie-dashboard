import { expect, type Page, test } from "@playwright/test";
import { parseReport, type Snapshot } from "./report";
import REPORT from "./report.json" with { type: "json" };

const NOW = Date.parse("2026-12-24T12:00:00Z");
const MINUTE = 60 * 1000;

const { health } = REPORT;
const deploy = (state: string) => ({ ...health, deploy: { ...health.deploy, state } });
const calm = { ...REPORT, health: { ...health, deploy: null }, errors: [] };

async function show(page: Page, report: object | null, silence = 0) {
  await page.clock.install();
  await page.route("**/latest", async (route) => {
    const response = await route.fetch();
    const { build } = (await response.json()) as Snapshot;
    const parsed = report && parseReport(JSON.stringify(report));
    const entry = parsed && { receivedAt: NOW - silence, report: parsed };
    await route.fulfill({ json: { build, now: NOW, entry } satisfies Snapshot });
  });
  await page.goto("/");
  const refreshed = page.waitForResponse("**/latest");
  await page.clock.runFor(MINUTE + 1);
  await refreshed;
}

const cases: [name: string, shown: string, report: object | null, silence?: number][] = [
  ["empty", "見張りからの報告は、まだ届いていません。", null],
  ["no-health", "バージョンと件数は、まだ届いていません。", { state: "up" }],
  ["calm", "ワーカー", calm],
  ["preparing", "起動中", { ...REPORT, health: deploy("preparing") }],
  ["waiting", "切り替え待ち", REPORT],
  ["failed", "デプロイ失敗", { ...REPORT, health: deploy("failed") }],
  ["silent", "応答なし", { ...REPORT, state: "silent" }],
  ["down", "停止中", { ...REPORT, state: "down" }],
  ["unknown", "状態不明", REPORT, 4 * MINUTE],
  [
    "errors",
    "12/24 21:00 reflect 20",
    {
      ...calm,
      errors: Array.from({ length: 20 }, (_, i) => ({
        at: REPORT.last_alive,
        kind: `reflect ${i + 1}`,
      })),
    },
  ],
];

for (const [name, shown, report, silence] of cases) {
  test(name, async ({ page }) => {
    await show(page, report, silence);
    await expect(page.getByText(shown, { exact: true }).first()).toBeAttached();
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
  });
}

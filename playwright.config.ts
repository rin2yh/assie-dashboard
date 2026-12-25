import { defineConfig } from "@playwright/test";
import playwright from "@playwright/test/package.json" with { type: "json" };

const APP = "http://localhost:5199";
const BROWSER = 5198;
export const CONTAINER = "assie-dashboard-vrt";
const IMAGE = `mcr.microsoft.com/playwright:v${playwright.version}-noble`;

export default defineConfig({
  testDir: "src",
  testMatch: "**/*.vrt.ts",
  snapshotPathTemplate: "{testDir}/__screenshots__/{arg}-{projectName}{ext}",
  globalTeardown: "./playwright.teardown.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: APP,
    locale: "ja-JP",
    connectOptions: { wsEndpoint: `ws://127.0.0.1:${BROWSER}/`, exposeNetwork: "<loopback>" },
    contextOptions: { reducedMotion: "reduce" },
  },
  projects: [
    { name: "light", use: { viewport: { width: 390, height: 844 }, colorScheme: "light" } },
    { name: "dark", use: { viewport: { width: 320, height: 568 }, colorScheme: "dark" } },
  ],
  webServer: [
    { command: "vite dev --port 5199 --strictPort", url: APP },
    {
      command: [
        `docker rm -f ${CONTAINER} 2> /dev/null; exec docker run --rm --init --ipc=host --name ${CONTAINER}`,
        `-p 127.0.0.1:${BROWSER}:${BROWSER}`,
        '-v "$PWD/node_modules:/node_modules:ro"',
        IMAGE,
        `node /node_modules/playwright/cli.js run-server --host 0.0.0.0 --port ${BROWSER}`,
      ].join(" "),
      wait: { stdout: /Listening on/ },
      timeout: 5 * 60 * 1000,
    },
  ],
});

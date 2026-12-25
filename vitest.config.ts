import { join } from "node:path";
import panda from "@pandacss/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { ENDPOINT } from "./vitest.browser.ts";

const screen = (colorScheme: "light" | "dark", width: number) => ({
  browser: "chromium" as const,
  name: `vrt ${colorScheme}`,
  viewport: { width, height: 1000 },
  provider: playwright({
    connectOptions: { wsEndpoint: ENDPOINT, exposeNetwork: "<loopback>" },
    contextOptions: { colorScheme, reducedMotion: "reduce" },
  }),
});

export default defineConfig({
  test: {
    attachmentsDir: "vrt-report",
    projects: [
      { test: { name: "unit", include: ["src/**/*.test.ts"] } },
      {
        plugins: [panda()],
        test: {
          name: "vrt",
          include: ["src/**/*.vrt.tsx"],
          globalSetup: "./vitest.browser.ts",
          browser: {
            enabled: true,
            headless: true,
            screenshotFailures: false,
            instances: [screen("light", 390), screen("dark", 320)],
            expect: {
              toMatchScreenshot: {
                resolveScreenshotPath: ({
                  root,
                  testFileDirectory,
                  screenshotDirectory,
                  arg,
                  ext,
                }) => join(root, testFileDirectory, screenshotDirectory, `${arg}${ext}`),
              },
            },
          },
        },
      },
    ],
  },
});

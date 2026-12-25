import { join } from "node:path";
import panda from "@pandacss/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import { ENDPOINT } from "./vitest.browser.ts";

const screen = (colorScheme: "light" | "dark", width: number) => ({
  browser: "chromium" as const,
  name: colorScheme,
  viewport: { width, height: 1000 },
  provider: playwright({
    connectOptions: { wsEndpoint: ENDPOINT, exposeNetwork: "<loopback>" },
    contextOptions: { colorScheme, reducedMotion: "reduce" },
  }),
});

export default defineConfig({
  plugins: [panda()],
  test: {
    include: ["src/**/*.vrt.tsx"],
    globalSetup: "./vitest.browser.ts",
    attachmentsDir: "vrt-report",
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
      instances: [screen("light", 390), screen("dark", 320)],
      expect: {
        toMatchScreenshot: {
          resolveScreenshotPath: ({ root, testFileDirectory, screenshotDirectory, arg, ext }) =>
            join(root, testFileDirectory, screenshotDirectory, `${arg}${ext}`),
        },
      },
    },
  },
});

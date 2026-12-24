import { defineConfig, exports } from "cf/config";
import * as entrypoint from "./src/worker.ts" with { type: "cf-worker" };

export default defineConfig(({ mode }) => ({
  worker: {
    name: "assie-dashboard",
    entrypoint,
    compatibilityDate: "2026-12-17",
    domains: ["assie-dashboard.rin2yh.com"],
    workersDev: false,
    previewUrls: false,
    observability: {
      redactQueryString: true,
      logs: { enabled: true },
      traces: { enabled: true },
      issues: { enabled: true },
    },
    ...(mode === "development" && { access: { dev: { aud: "dev" } } }),
    exports: {
      Latest: exports.durableObject({ storage: "sqlite" }),
    },
  },
}));

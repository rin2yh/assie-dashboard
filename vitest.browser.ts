import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { resolve } from "node:path";
import playwright from "playwright/package.json" with { type: "json" };

const PORT = 5198;
const CONTAINER = "assie-dashboard-vrt";
const IMAGE = `mcr.microsoft.com/playwright:v${playwright.version}-noble`;

export const ENDPOINT = `ws://127.0.0.1:${PORT}/`;

const remove = () => execFileSync("docker", ["rm", "-f", CONTAINER], { stdio: "ignore" });

export async function setup() {
  remove();
  const container = spawn(
    "docker",
    [
      "run",
      "--rm",
      "--init",
      "--ipc=host",
      "--name",
      CONTAINER,
      "-p",
      `127.0.0.1:${PORT}:${PORT}`,
      "-v",
      `${resolve("node_modules")}:/node_modules:ro`,
      IMAGE,
      "node",
      "/node_modules/playwright/cli.js",
      "run-server",
      "--host",
      "0.0.0.0",
      "--port",
      String(PORT),
    ],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  const failed = once(container, "exit").then(() => {
    throw new Error("撮影用のブラウザを起動できませんでした");
  });
  await Promise.race([once(container.stdout, "data"), failed]);
  return remove;
}

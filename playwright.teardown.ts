import { execFileSync } from "node:child_process";
import { CONTAINER } from "./playwright.config";

export default function teardown() {
  execFileSync("docker", ["rm", "-f", CONTAINER]);
}

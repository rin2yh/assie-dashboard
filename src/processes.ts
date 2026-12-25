import { time } from "./format";
import type { Health, State } from "./report";

export interface Look {
  tone: "good" | "warn" | "bad" | "quiet" | "info";
  label: string;
  flows?: boolean;
}

export interface Process {
  id: "watch" | "parent" | "worker" | "next";
  column: number;
  row: number;
  name: string;
  version?: string;
  look: Look;
  note?: string;
  link?: { from: Process["id"]; look: Look };
}

const UP: Look = { tone: "good", label: "動作中", flows: true };
const UNKNOWN: Look = { tone: "quiet", label: "不明" };
const STATES: Record<State, Look> = {
  up: UP,
  silent: { tone: "warn", label: "応答なし" },
  down: { tone: "bad", label: "停止中" },
};
const DEPLOYS = new Map<string, Look>([
  ["preparing", { tone: "warn", label: "起動中", flows: true }],
  ["waiting", { tone: "info", label: "切り替え待ち", flows: true }],
  ["failed", { tone: "bad", label: "デプロイ失敗" }],
]);

export function processes(health: Health, state: State, reported: boolean): Process[] {
  const { deploy } = health;
  const daemon = reported ? STATES[state] : UNKNOWN;
  const alive = reported && state === "up";
  const running: Process[] = [
    {
      id: "watch",
      column: 0,
      row: 0,
      name: "見張り",
      look: reported ? UP : { ...UNKNOWN, label: "報告なし" },
    },
    {
      id: "parent",
      column: 1,
      row: 0,
      name: "親プロセス",
      version: health.supervisorVersion || "不明",
      look: alive ? UP : UNKNOWN,
      link: { from: "watch", look: daemon },
    },
    {
      id: "worker",
      column: 2,
      row: deploy ? -0.5 : 0,
      name: deploy ? "旧ワーカー" : "ワーカー",
      version: health.version || "不明",
      look: daemon,
      note: `${time(health.startedAt)} 起動`,
      link: { from: "parent", look: daemon },
    },
  ];
  if (!deploy) return running;

  const known = alive || deploy.state === "failed";
  const look = known
    ? (DEPLOYS.get(deploy.state) ?? { tone: "quiet", label: deploy.state })
    : UNKNOWN;
  return [
    ...running,
    {
      id: "next",
      column: 2,
      row: 0.5,
      name: "新ワーカー",
      version: deploy.version || "—",
      look,
      note: time(deploy.at),
      link: { from: "parent", look },
    },
  ];
}

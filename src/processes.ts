import { time } from "./format";
import type { Health, State } from "./report";
import type { Tone } from "./tone";

export interface Look {
  tone: Tone;
  label: string;
  flows?: boolean;
}

export interface Process {
  id: string;
  x: number;
  y: number;
  name: string;
  version?: string;
  look: Look;
  note?: string;
  waiting?: number;
  todo?: string;
  link?: { from: string; look: Look; watches?: boolean };
}

const MIDDLE = 98;
const COLUMNS = { watch: 44, parent: 152, worker: 266 };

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

const asking = (count: number): Look => ({ tone: "warn", label: `許可待ち ${count}` });
const todo = ({ questions, items }: Health) =>
  [questions && `質問 ${questions}`, items && `未対応 ${items}`].filter(Boolean).join("・");

export function processes(health: Health, state: State, reported: boolean): Process[] {
  const { deploy } = health;
  const daemon = reported ? STATES[state] : UNKNOWN;
  const alive = reported && state === "up";
  const worker = `worker ${health.version}`;
  const running: Process[] = [
    {
      id: "watch",
      x: COLUMNS.watch,
      y: MIDDLE,
      name: "見張り",
      look: reported ? UP : { ...UNKNOWN, label: "報告なし" },
    },
    {
      id: "parent",
      x: COLUMNS.parent,
      y: MIDDLE,
      name: "親プロセス",
      version: health.supervisorVersion || "不明",
      look: alive ? UP : UNKNOWN,
      link: { from: "watch", look: daemon, watches: true },
    },
    {
      id: worker,
      x: COLUMNS.worker,
      y: deploy ? 34 : MIDDLE,
      name: deploy ? "旧ワーカー" : "ワーカー",
      version: health.version || "不明",
      look: alive && health.permissions > 0 ? asking(health.permissions) : daemon,
      note: `${time(health.startedAt)} 起動`,
      waiting: alive ? health.waiting : 0,
      todo: alive ? todo(health) : "",
      link: { from: "parent", look: daemon },
    },
  ];
  if (!deploy) return running;

  const next = `worker ${deploy.version}`;
  const known = alive || deploy.state === "failed";
  const look = known
    ? (DEPLOYS.get(deploy.state) ?? { tone: "quiet", label: deploy.state })
    : UNKNOWN;
  return [
    ...running,
    {
      id: next === worker ? `${next} next` : next,
      x: COLUMNS.worker,
      y: 162,
      name: "新ワーカー",
      version: deploy.version || "—",
      look,
      note: time(deploy.at),
      link: { from: "parent", look },
    },
  ];
}

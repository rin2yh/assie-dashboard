import { time } from "./format";
import { type Health, NO_WORK, type State, type Work } from "./report";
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
  title?: string;
  version?: string;
  look: Look;
  note?: string;
  waiting?: number;
  link?: { from: string; look: Look; plain?: boolean };
}

const MIDDLE = 110;
const TOP = 28;
const GAP = 82;
const MOST = 3;
const COLUMNS = { watch: 28, parent: 98, worker: 172, queue: 221, claude: 282 };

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

const WORKING: Look = { tone: "good", label: "", flows: true };
const ASKING: Look = { tone: "ask", label: "許可待ち" };
const QUEUED: Look = { tone: "info", label: "" };

const KINDS = new Map<string, { short: string; full: (work: Work) => string }>([
  ["dm", { short: "DM", full: () => "DM の会話" }],
  [
    "channel",
    { short: "チャンネル", full: ({ name }) => (name ? `#${name} の依頼` : "チャンネルの依頼") },
  ],
  [
    "routine",
    { short: "ルーティン", full: ({ name }) => (name ? `ルーティン「${name}」` : "ルーティン") },
  ],
  [
    "item",
    { short: "承認の実行", full: ({ item }) => (item ? `承認の実行 #${item}` : "承認の実行") },
  ],
]);

export const describe = (work: Work): string =>
  KINDS.get(work.kind)?.full(work) ?? "そのほかの作業";

export const lookOf = ({ asking }: Work): Look => (asking ? ASKING : WORKING);

const UNKNOWN_ASKING: Work = { ...NO_WORK, asking: true };

export function arrange({ works, running, permissions }: Health): { works: Work[]; total: number } {
  const listed = works.filter((w) => w.asking);
  const nameless = works.length > 0 ? 1 : MOST;
  const asking =
    listed.length > 0
      ? listed
      : Array.from(
          { length: Math.min(permissions, nameless, Math.max(running, 1)) },
          () => UNKNOWN_ASKING,
        );
  const all = [...asking, ...works.filter((w) => !w.asking)];
  return { works: all, total: Math.max(running, all.length) };
}

const queue = (waiting: number, worker: string, y: number): Process => ({
  id: "queue",
  x: COLUMNS.queue,
  y,
  name: "順番待ち",
  look: QUEUED,
  waiting,
  link: { from: worker, look: UP, plain: true },
});

function claudes(health: Health, from: string, y: number): Process[] {
  const { works, total } = arrange(health);
  const shown = Math.min(total, MOST);
  const top = Math.max(TOP, y - ((shown - 1) * GAP) / 2);
  return Array.from({ length: shown }, (_, i) => {
    const work = works[i] ?? NO_WORK;
    const look = lookOf(work);
    const name = KINDS.get(work.kind)?.short ?? "claude";
    const rest = i === shown - 1 ? total - shown : 0;
    return {
      id: `claude ${i + 1}`,
      x: COLUMNS.claude,
      y: top + i * GAP,
      name: rest ? `${name} +${rest}` : name,
      title: work.kind ? describe(work) + (rest ? ` ほか ${rest} 件` : "") : undefined,
      look,
      link: { from, look },
    };
  });
}

export function processes(health: Health, state: State, reported: boolean): Process[] {
  const { deploy } = health;
  const daemon = reported ? STATES[state] : UNKNOWN;
  const alive = reported && state === "up";
  const worker = `worker ${health.version}`;
  const y = deploy ? TOP : MIDDLE;
  const queued = alive && health.waiting > 0;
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
      link: { from: "watch", look: daemon, plain: true },
    },
    {
      id: worker,
      x: COLUMNS.worker,
      y,
      name: deploy ? "旧ワーカー" : "ワーカー",
      version: health.version || "不明",
      look: daemon,
      note: `${time(health.startedAt)} 起動`,
      link: { from: "parent", look: daemon },
    },
    ...(queued ? [queue(health.waiting, worker, y)] : []),
    ...(alive ? claudes(health, queued ? "queue" : worker, y) : []),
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
      y: 182,
      name: "新ワーカー",
      version: deploy.version || "—",
      look,
      note: time(deploy.at),
      link: { from: "parent", look },
    },
  ];
}

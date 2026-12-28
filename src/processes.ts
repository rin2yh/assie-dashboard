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
  count?: number;
  asking?: number;
  waiting?: number;
  link?: { from: string; look: Look; plain?: boolean };
}

const MIDDLE = 112;
const TOP = 28;
const GAP = 84;
const DROP = 70;
const MOST = 3;
const COLUMNS = { watch: 25, parent: 92, worker: 166, queue: 218, claude: 282 };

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

interface Kind {
  short: string;
  full: (work: Work) => string;
}

const OTHER: Kind = { short: "そのほか", full: () => "そのほかの作業" };
const KINDS = new Map<string, Kind>([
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

const kindOf = ({ kind }: Work): Kind => KINDS.get(kind) ?? OTHER;

export const describe = (work: Work): string => kindOf(work).full(work);

export const lookOf = ({ asking }: Pick<Work, "asking">): Look => (asking ? ASKING : WORKING);

const UNKNOWN_ASKING: Work = { ...NO_WORK, asking: true };

export function arrange({ works, running, permissions }: Health): { works: Work[]; total: number } {
  const listed = works.filter((w) => w.asking);
  const asking = listed.length > 0 || permissions === 0 ? listed : [UNKNOWN_ASKING];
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

type Claude = Pick<Process, "id" | "name" | "title" | "look" | "count" | "asking">;

function unnamed({ running, permissions }: Health): Claude[] {
  const total = Math.max(running, permissions > 0 ? 1 : 0);
  const shown = Math.min(total, MOST);
  return Array.from({ length: shown }, (_, i) => {
    const rest = i === shown - 1 ? total - shown : 0;
    return {
      id: `claude ${i + 1}`,
      name: rest ? `claude +${rest}` : "claude",
      look: lookOf({ asking: i < permissions }),
    };
  });
}

function grouped(health: Health): Claude[] {
  const { works, total } = arrange(health);
  const rest = total - works.length;
  const groups = Map.groupBy(works, kindOf);
  if (rest > 0 && !groups.has(OTHER)) groups.set(OTHER, []);
  return [...groups].map(([kind, list]) => {
    const count = list.length + (kind === OTHER ? rest : 0);
    const asking = list.filter((w) => w.asking).length;
    const many = count > 1;
    return {
      id: `claude ${kind.short}`,
      name: kind.short,
      title: many ? undefined : kind.full(list[0] ?? NO_WORK),
      look: lookOf({ asking: asking > 0 }),
      count: many ? count : undefined,
      asking: many ? asking : undefined,
    };
  });
}

const claudes = (health: Health): Claude[] =>
  health.works.length > 0 ? grouped(health) : unnamed(health);

export function processes(health: Health, state: State, reported: boolean): Process[] {
  const { deploy } = health;
  const daemon = reported ? STATES[state] : UNKNOWN;
  const alive = reported && state === "up";
  const worker = `worker ${health.version}`;
  const queued = alive && health.waiting > 0;
  const working = alive ? claudes(health) : [];
  const half = ((working.length - 1) * GAP) / 2;
  const middle = Math.max(MIDDLE, TOP + half);
  const y = deploy ? middle - GAP : middle;
  const top = Math.max(TOP, y - half);
  const running: Process[] = [
    {
      id: "watch",
      x: COLUMNS.watch,
      y: middle,
      name: "見張り",
      look: reported ? UP : { ...UNKNOWN, label: "報告なし" },
    },
    {
      id: "parent",
      x: COLUMNS.parent,
      y: middle,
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
    ...working.map((claude, i) =>
      Object.assign(claude, {
        x: COLUMNS.claude,
        y: top + i * GAP,
        link: { from: queued ? "queue" : worker, look: claude.look },
      }),
    ),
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
      y: middle + DROP,
      name: "新ワーカー",
      version: deploy.version || "—",
      look,
      note: time(deploy.at),
      link: { from: "parent", look },
    },
  ];
}

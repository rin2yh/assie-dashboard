import * as v from "valibot";

const MAX_TEXT = 100;
const MAX_ERRORS = 20;
const MAX_WORKS = 20;

const text = v.pipe(
  v.fallback(v.string(), ""),
  v.transform((s) => s.slice(0, MAX_TEXT)),
);
const count = v.pipe(v.fallback(v.pipe(v.number(), v.safeInteger()), 0), v.toMinValue(0));

const deploy = v.object({ state: text, version: text, at: text });

export const NO_WORK = { kind: "", name: "", item: 0, startedAt: "", asking: false };

const work = v.fallback(
  v.pipe(
    v.object({
      kind: text,
      name: text,
      item: count,
      started_at: text,
      asking: v.fallback(v.boolean(), false),
    }),
    v.transform(({ started_at, ...rest }) => ({ ...rest, startedAt: started_at })),
  ),
  NO_WORK,
);

const works = v.pipe(
  v.fallback(v.array(v.unknown()), []),
  v.array(work),
  v.transform((list) =>
    list.toSorted((a, b) => Number(b.asking) - Number(a.asking)).slice(0, MAX_WORKS),
  ),
);

const health = v.pipe(
  v.object({
    version: text,
    supervisor_version: text,
    started_at: text,
    deploy: v.fallback(v.nullable(deploy), null),
    running: count,
    waiting: count,
    permissions: count,
    questions: count,
    items: count,
    works,
  }),
  v.transform(({ supervisor_version, started_at, questions, items, ...rest }) => ({
    ...rest,
    unanswered: questions + items,
    supervisorVersion: supervisor_version,
    startedAt: started_at,
  })),
);

const failure = v.fallback(
  v.object({
    at: text,
    kind: text,
    status: v.fallback(
      v.picklist(["unchecked", "investigating", "fixing", "resolved"]),
      "unchecked",
    ),
  }),
  { at: "", kind: "", status: "unchecked" },
);

const report = v.pipe(
  v.object({
    state: v.picklist(["up", "silent", "down"]),
    last_alive: text,
    health: v.fallback(v.nullable(health), null),
    errors: v.pipe(
      v.fallback(v.array(v.unknown()), []),
      v.transform((errors) => errors.slice(-MAX_ERRORS)),
      v.array(failure),
    ),
  }),
  v.transform(({ last_alive, ...rest }) => ({ ...rest, lastAlive: last_alive })),
);

const body = v.pipe(v.string(), v.parseJson(), report);

export type Report = v.InferOutput<typeof report>;
export type State = Report["state"];
export type Failure = Report["errors"][number];
export type FailureStatus = Failure["status"];
export type Health = NonNullable<Report["health"]>;
export type Work = Health["works"][number];
export type Deploy = NonNullable<Health["deploy"]>;

export interface Entry {
  receivedAt: number;
  report: Report;
}

export interface Snapshot {
  build: string;
  now: number;
  entry: Entry | null;
}

const ADDED = { works: [] as Work[] };

export function fillStored(entry: Entry): Entry {
  const { health: kept, errors } = entry.report;
  return {
    ...entry,
    report: {
      ...entry.report,
      health: kept && { ...ADDED, ...kept },
      errors: v.parse(v.array(failure), errors),
    },
  };
}

export function parseReport(input: string): Report | null {
  const result = v.safeParse(body, input);
  return result.success ? result.output : null;
}

import { type ReactNode, useMemo } from "react";
import { css, cx } from "../styled-system/css";
import { ago, time } from "./format";
import { Diagram } from "./Diagram";
import { processes } from "./processes";
import type { Entry, Failure, Health, Snapshot, State } from "./report";
import { type Tone, toned } from "./tone";

const QUIET_AFTER = 3 * 60 * 1000;

const STATES: Record<State, { tone: Tone; label: string; note: string }> = {
  up: { tone: "good", label: "動作中", note: "応答しています" },
  silent: { tone: "warn", label: "応答なし", note: "停止かどうかを確認中です" },
  down: { tone: "bad", label: "停止中", note: "再起動の結果は DM に届きます" },
};

const sub = css({ color: "sub" });
const item = css({ py: "0.25rem", overflowWrap: "anywhere" });

function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section
      className={css({
        bg: "card",
        border: "1px solid token(colors.line)",
        borderRadius: "0.75rem",
        padding: "1rem",
      })}
    >
      {title && (
        <h2
          className={css({ fontSize: "0.875rem", fontWeight: "700", color: "sub", mb: "0.5rem" })}
        >
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}

function Text({ children }: { children: ReactNode }) {
  return <p className={css({ mt: "0.25rem" })}>{children}</p>;
}

function Row({ name, value }: { name: string; value: string }) {
  return (
    <div
      className={css({
        display: "flex",
        justifyContent: "space-between",
        gap: "1rem",
        py: "0.25rem",
      })}
    >
      <dt className={css({ flex: "none", color: "sub" })}>{name}</dt>
      <dd className={css({ textAlign: "right", overflowWrap: "anywhere" })}>{value}</dd>
    </div>
  );
}

function Count({ name, value, asks }: { name: string; value: number; asks?: boolean }) {
  return (
    <div
      className={css({
        display: "flex",
        flexDirection: "column-reverse",
        justifyContent: "space-between",
        textAlign: "center",
        gridColumn: asks ? "span 2" : "span 3",
      })}
    >
      <dt className={css({ fontSize: "0.8rem", color: "sub" })}>{name}</dt>
      <dd
        className={css({
          fontSize: "1.75rem",
          fontWeight: "700",
          color: asks && value > 0 ? "warn" : undefined,
        })}
      >
        {value}
      </dd>
    </div>
  );
}

function Life({ entry, now, reported }: { entry: Entry; now: number; reported: boolean }) {
  const { report, receivedAt } = entry;
  const last = STATES[report.state];
  const { tone, label, note } = reported
    ? last
    : {
        tone: "quiet" as const,
        label: "状態不明",
        note: `報告がありません（最後は${last.label}）`,
      };
  return (
    <Card>
      <div
        className={cx(
          toned({ tone }),
          css({ fontSize: "2rem", fontWeight: "700", lineHeight: "1.3" }),
        )}
      >
        {label}
      </div>
      <Text>{note}</Text>
      <dl>
        <Row name="最後の報告" value={`${time(receivedAt)}（${ago(now - receivedAt)}）`} />
        <Row name="最後の応答" value={time(report.lastAlive)} />
      </dl>
    </Card>
  );
}

function Counts({ health }: { health: Health }) {
  return (
    <Card title="件数">
      <dl
        className={css({ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: "0.5rem" })}
      >
        <Count name="作業中" value={health.running} />
        <Count name="順番待ちの依頼" value={health.waiting} />
        <Count name="許可待ち" value={health.permissions} asks />
        <Count name="質問" value={health.questions} asks />
        <Count name="未対応" value={health.items} asks />
      </dl>
    </Card>
  );
}

function Errors({ errors }: { errors: Failure[] }) {
  return (
    <Card title="最近のエラー">
      <div
        className={css({ maxHeight: "7.35rem", overflowY: "auto" })}
        tabIndex={0}
        role="region"
        aria-label="最近のエラー"
      >
        <ul>
          {errors.length === 0 && <li className={item}>ありません</li>}
          {errors.toReversed().map((e, i) => (
            <li key={i} className={item}>
              <time className={sub}>{time(e.at)}</time>
              {` ${e.kind}`}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function Processes({
  health,
  state,
  reported,
}: {
  health: Health;
  state: State;
  reported: boolean;
}) {
  const list = useMemo(() => processes(health, state, reported), [health, state, reported]);
  return (
    <Card title="プロセス">
      <Diagram list={list} />
    </Card>
  );
}

function Status({ entry, now }: { entry: Entry; now: number }) {
  const { health, state, errors } = entry.report;
  const reported = now - entry.receivedAt <= QUIET_AFTER;
  return (
    <>
      <Life entry={entry} now={now} reported={reported} />
      {health ? (
        <Counts health={health} />
      ) : (
        <Card>
          <Text>バージョンと件数は、まだ届いていません。</Text>
        </Card>
      )}
      {health && <Processes health={health} state={state} reported={reported} />}
      <Errors errors={errors} />
    </>
  );
}

export function App({ snapshot, stale }: { snapshot: Snapshot; stale: boolean }) {
  return (
    <>
      <header
        className={css({
          maxWidth: "32rem",
          mx: "auto",
          px: "1rem",
          pt: "1rem",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          gap: "1rem",
          fontSize: "0.8rem",
        })}
      >
        <h1 className={css({ fontSize: "1rem", fontWeight: "700" })}>assie の様子</h1>
        <span className={css({ color: "bad" })} hidden={!stale}>
          画面を更新できていません
        </span>
      </header>
      <main
        className={css({
          maxWidth: "32rem",
          mx: "auto",
          px: "1rem",
          pt: "0.75rem",
          pb: "1rem",
          display: "grid",
          gap: "0.75rem",
        })}
      >
        {snapshot.entry ? (
          <Status entry={snapshot.entry} now={snapshot.now} />
        ) : (
          <Card>
            <Text>見張りからの報告は、まだ届いていません。</Text>
          </Card>
        )}
      </main>
    </>
  );
}

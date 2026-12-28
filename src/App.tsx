import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { css, cx } from "../styled-system/css";
import { ago, time } from "./format";
import { Diagram } from "./Diagram";
import { arrange, describe, lookOf, processes } from "./processes";
import type { Entry, Failure, FailureStatus, Health, Snapshot, State, Work } from "./report";
import { type Tone, toned } from "./tone";

const QUIET_AFTER = 3 * 60 * 1000;
const SHOWN_WORKS = 5;

const STATES: Record<State, { tone: Tone; label: string; note: string }> = {
  up: { tone: "good", label: "動作中", note: "応答しています" },
  silent: { tone: "warn", label: "応答なし", note: "停止かどうかを確認中です" },
  down: { tone: "bad", label: "停止中", note: "再起動の結果は DM に届きます" },
};

const HANDLED: Record<FailureStatus, { tone: Tone; label: string; icon: string; note: string }> = {
  unchecked: {
    tone: "bad",
    label: "未確認",
    icon: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7.5v5.5M12 16.5v.01",
    note: "まだ調べていません",
  },
  investigating: {
    tone: "warn",
    label: "調査中",
    icon: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13M15.5 15.5l5 5",
    note: "原因を調べています",
  },
  fixing: {
    tone: "info",
    label: "対応中",
    icon: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z",
    note: "原因が分かり、直しています（反映待ちを含む）",
  },
  resolved: {
    tone: "good",
    label: "解消済み",
    icon: "M4.5 12.5l5 5l10-11",
    note: "直ったことを確かめました",
  },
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
        minWidth: "0",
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

function Count({ name, value, asks }: { name: string; value: number; asks?: Tone }) {
  return (
    <div
      className={css({
        display: "flex",
        flexDirection: "column-reverse",
        justifyContent: "space-between",
        textAlign: "center",
      })}
    >
      <dt className={css({ fontSize: "0.8rem", color: "sub" })}>{name}</dt>
      <dd
        className={cx(
          asks && value > 0 && toned({ tone: asks }),
          css({ fontSize: "1.75rem", fontWeight: "700" }),
        )}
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
        className={css({ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: "0.5rem" })}
      >
        <Count name="作業中" value={health.running} />
        <Count name="順番待ちの依頼" value={health.waiting} />
        <Count name="許可待ち" value={health.permissions} asks="ask" />
        <Count name="返事待ち" value={health.unanswered} asks="warn" />
      </dl>
    </Card>
  );
}

const cell = css({ py: "0.25rem", whiteSpace: "nowrap" });
const small = css({ fontSize: "0.8rem" });

function Handled({ status, named }: { status: FailureStatus; named?: boolean }) {
  const { tone, label, icon } = HANDLED[status];
  return (
    <span
      className={cx(
        toned({ tone }),
        css({ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontWeight: "700" }),
      )}
    >
      <svg
        viewBox="0 0 24 24"
        role={named ? undefined : "img"}
        aria-hidden={named}
        aria-label={named ? undefined : label}
        className={css({
          width: "1.15rem",
          height: "1.15rem",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "2.25",
          strokeLinecap: "round",
          strokeLinejoin: "round",
        })}
      >
        <path d={icon} />
      </svg>
      {named && label}
    </span>
  );
}

function Detail({ failure, onClose }: { failure: Failure; onClose: () => void }) {
  const { at, kind, status } = failure;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog
      ref={dialog}
      aria-label="エラーの詳細"
      onClose={onClose}
      closedby="any"
      className={css({
        margin: "auto",
        width: "calc(100% - 2rem)",
        maxWidth: "24rem",
        maxHeight: "80dvh",
        overflowY: "auto",
        bg: "card",
        color: "inherit",
        border: "1px solid token(colors.line)",
        borderRadius: "0.75rem",
        _backdrop: { bg: "rgb(0 0 0 / 0.6)" },
      })}
    >
      <div className={css({ padding: "1rem" })}>
        <p className={css({ fontWeight: "700", overflowWrap: "anywhere" })}>{kind}</p>
        <p className={css({ mt: "0.5rem" })}>
          <Handled status={status} named />
          <span className={cx(sub, small, css({ display: "block", mt: "0.25rem" }))}>
            {HANDLED[status].note}
          </span>
        </p>
        <p className={cx(sub, small, css({ mt: "0.25rem" }))}>{time(at)} に発生</p>
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className={css({
            mt: "1rem",
            width: "100%",
            py: "0.5rem",
            border: "1px solid token(colors.line)",
            borderRadius: "0.5rem",
            cursor: "pointer",
          })}
        >
          閉じる
        </button>
      </div>
    </dialog>
  );
}

const keyOf = ({ at, kind }: Failure) => `${at} ${kind}`;

function Errors({ errors }: { errors: Failure[] }) {
  const [opened, open] = useState("");
  const shown = errors.find((e) => keyOf(e) === opened);
  return (
    <Card title="最近のエラー">
      {errors.length === 0 ? (
        <p className={item}>ありません</p>
      ) : (
        <div
          className={css({ maxHeight: "12rem", overflowY: "auto" })}
          tabIndex={0}
          role="region"
          aria-label="最近のエラー"
        >
          <table
            className={css({ width: "100%", tableLayout: "fixed", borderCollapse: "collapse" })}
          >
            <thead className={cx(sub, css({ fontSize: "0.6rem" }))}>
              <tr>
                <th className={cx(cell, css({ width: "1.75rem", textAlign: "left" }))}>状態</th>
                <th className={cx(cell, css({ textAlign: "left" }))}>内容</th>
                <th className={cx(cell, css({ width: "3.75rem", textAlign: "right" }))}>時刻</th>
              </tr>
            </thead>
            <tbody>
              {errors.toReversed().map((e) => (
                <tr
                  key={keyOf(e)}
                  onClick={() => open(keyOf(e))}
                  className={css({ borderTop: "1px solid token(colors.line)", cursor: "pointer" })}
                >
                  <td className={cx(cell, css({ lineHeight: "0" }))}>
                    <Handled status={e.status} />
                  </td>
                  <td className={cx(cell, css({ pr: "0.5rem" }))}>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      className={cx(
                        e.status === "resolved" && sub,
                        css({
                          display: "block",
                          width: "100%",
                          textAlign: "left",
                          truncate: true,
                          cursor: "pointer",
                        }),
                      )}
                    >
                      {e.kind}
                    </button>
                  </td>
                  <td className={cx(cell, sub, css({ fontSize: "0.6rem", textAlign: "right" }))}>
                    <time>{time(e.at)}</time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shown && <Detail failure={shown} onClose={() => open("")} />}
    </Card>
  );
}

function Doing({ work, now }: { work: Work; now: number }) {
  const { tone, label } = lookOf(work);
  const started = Date.parse(work.startedAt);
  return (
    <li
      className={css({
        display: "grid",
        gridTemplateColumns: "auto 1fr",
        columnGap: "0.5rem",
        py: "0.25rem",
      })}
    >
      <span
        className={cx(
          toned({ tone }),
          css({
            width: "0.75rem",
            height: "0.75rem",
            mt: "0.3rem",
            borderRadius: "50%",
            border: "2px solid currentColor",
          }),
        )}
      />
      <div className={css({ minWidth: "0" })}>
        <p className={css({ fontSize: "0.9rem", lineHeight: "1.4rem", truncate: true })}>
          {describe(work)}
        </p>
        <p className={css({ height: "1.2rem", fontSize: "0.8rem", lineHeight: "1.2rem" })}>
          {label && (
            <span className={cx(toned({ tone }), css({ fontWeight: "700", mr: "0.5rem" }))}>
              {label}
            </span>
          )}
          {!Number.isNaN(started) && <span className={sub}>{ago(now - started)}に開始</span>}
        </p>
      </div>
    </li>
  );
}

function Works({ health, now }: { health: Health; now: number }) {
  if (health.works.length === 0) return null;
  const { works, total } = arrange(health);
  const asking = works.filter((w) => w.asking);
  const running = works.filter((w) => !w.asking);
  const count = total - asking.length;
  const rest = count - running.length;
  return (
    <div
      className={css({ mt: "0.75rem", pt: "0.5rem", borderTop: "1px solid token(colors.line)" })}
    >
      {asking.length > 0 && (
        <ul aria-label="許可待ちの作業">
          {asking.map((work, i) => (
            <Doing key={i} work={work} now={now} />
          ))}
        </ul>
      )}
      {count > 0 && (
        <details>
          <summary
            className={css({
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              py: "0.25rem",
              fontSize: "0.9rem",
              cursor: "pointer",
              listStyle: "none",
              "&::-webkit-details-marker": { display: "none" },
            })}
          >
            <span
              aria-hidden
              className={cx(
                sub,
                css({
                  width: "0.75rem",
                  fontSize: "0.7rem",
                  textAlign: "center",
                  "details[open] &": { transform: "rotate(90deg)" },
                }),
              )}
            >
              ▶
            </span>
            動作中 {count} 件
          </summary>
          <div
            className={css({ maxHeight: "15.5rem", overflowY: "auto" })}
            tabIndex={0}
            role="region"
            aria-label="動作中の作業"
          >
            <ul>
              {running.map((work, i) => (
                <Doing key={i} work={work} now={now} />
              ))}
              {rest > 0 && <li className={cx(item, sub)}>ほか {rest} 件</li>}
            </ul>
          </div>
          {running.length + Number(rest > 0) > SHOWN_WORKS && (
            <p className={cx(sub, small, css({ mt: "0.25rem", textAlign: "right" }))}>
              スクロールで続き
            </p>
          )}
        </details>
      )}
    </div>
  );
}

function Processes({
  health,
  state,
  reported,
  now,
}: {
  health: Health;
  state: State;
  reported: boolean;
  now: number;
}) {
  const list = useMemo(() => processes(health, state, reported), [health, state, reported]);
  return (
    <Card title="プロセス">
      <Diagram list={list} />
      {reported && state === "up" && <Works health={health} now={now} />}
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
      {health && <Processes health={health} state={state} reported={reported} now={now} />}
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

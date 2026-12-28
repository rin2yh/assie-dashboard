import {
  Background,
  type Edge,
  type EdgeProps,
  getBezierPath,
  getViewportForBounds,
  Handle,
  MarkerType,
  type Node,
  type NodeProps,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useViewportStore,
} from "@xyflow/react";
import { useMemo, useSyncExternalStore } from "react";
import { css, cx } from "../styled-system/css";
import { token } from "../styled-system/tokens";
import type { Look, Process } from "./processes";
import { toned } from "./tone";

const RADIUS = 23;
const SIZE = RADIUS * 2;
const HANDLE = { y: RADIUS, width: 0, height: 0 };
const handles = (half: number) => [
  { ...HANDLE, type: "target" as const, position: Position.Left, x: RADIUS - half - 5 },
  { ...HANDLE, type: "source" as const, position: Position.Right, x: RADIUS + half + 3 },
];
const counted = (count = 0) => (count > 99 ? "99+" : String(count));
const widthOf = (value: string) => 12 + value.length * 6;
const WIDTH = 320;
const HEIGHT = 256;
const BELOW = 60;
const ZOOM = { min: 0.1, max: 4 };

type ProcessNode = Node<{ process: Process }, "process" | "queue">;
type LinkEdge = Edge<{ look: Look; plain?: boolean }, "link">;

const subscribe = () => () => {};
const short = (v: string) => (v.length > 8 ? `${v.slice(0, 7)}…` : v);
const pieces = (count = 0) => (count ? `${count} 件` : "");
export const summary = (process: Process) => {
  const { name, title = name, count, version, look, asking, note, waiting } = process;
  return [title, pieces(count), version, look.label, pieces(asking), note, pieces(waiting)]
    .filter(Boolean)
    .join(" ");
};
export const heightOf = (list: Process[]) => Math.max(HEIGHT, ...list.map(({ y }) => y + BELOW));

function Handles({ half }: { half: number }) {
  return handles(half).map(({ type, position, x, y }) => (
    <Handle key={type} type={type} position={position} style={{ left: x, top: y }} />
  ));
}

function Eye() {
  return (
    <>
      <path
        className={css({
          fill: "none",
          stroke: "currentColor",
          strokeWidth: "2",
          strokeLinejoin: "round",
        })}
        d="M-13 0Q0 -14 13 0Q0 14 -13 0Z"
      />
      <circle className={css({ fill: "currentColor" })} r="4" />
    </>
  );
}

function Prompt() {
  return (
    <path
      className={css({
        fill: "none",
        stroke: "currentColor",
        strokeWidth: "2.5",
        strokeLinecap: "round",
        strokeLinejoin: "round",
      })}
      d="M-9 -6L-3 0L-9 6M1 6H9"
    />
  );
}

const icons = new Map([
  ["watch", <Eye key="watch" />],
  ["claude", <Prompt key="claude" />],
]);

function Pill({ value, box, label }: { value: string; box: string; label: string }) {
  const width = widthOf(value);
  return (
    <>
      <rect className={box} x={-width / 2} y={-9} width={width} height={18} rx={9} />
      <text className={cx(label, css({ fontWeight: "700" }))} y={4}>
        {value}
      </text>
    </>
  );
}

function Queue({ data: { process } }: NodeProps<ProcessNode>) {
  const value = counted(process.waiting);
  const half = widthOf(value) / 2;
  return (
    <>
      <Handles half={half} />
      <svg
        className={css({
          display: "block",
          overflow: "visible",
          fontSize: "11px",
          fontWeight: "700",
          textAnchor: "middle",
          animation: "enter 0.9s ease-in-out",
        })}
        width={SIZE}
        height={SIZE}
        viewBox={`${-RADIUS} ${-RADIUS} ${SIZE} ${SIZE}`}
      >
        <title>{summary(process)}</title>
        <Pill value={value} box={css({ fill: "info" })} label={css({ fill: "card" })} />
        <text
          className={css({
            fill: "info",
            fontSize: "9.5px",
            stroke: "bg",
            strokeWidth: "3",
            paintOrder: "stroke",
          })}
          x={-5}
          y={21}
        >
          {process.name}
        </text>
      </svg>
    </>
  );
}

function Circle({ data: { process } }: NodeProps<ProcessNode>) {
  const { id, name, version = "", look, note, count } = process;
  const lost = look.tone === "quiet" || look.tone === "bad";
  return (
    <>
      <Handles half={RADIUS} />
      <svg
        className={cx(
          toned({ tone: look.tone }),
          css({
            display: "block",
            overflow: "visible",
            fontSize: "11px",
            textAnchor: "middle",
            animation: "enter 0.9s ease-in-out",
          }),
        )}
        width={SIZE}
        height={SIZE}
        viewBox={`${-RADIUS} ${-RADIUS} ${SIZE} ${SIZE}`}
      >
        <title>{summary(process)}</title>
        <circle
          className={css({
            fill: "currentColor",
            opacity: "0.12",
            transform: "scale(1.2)",
            animation: look.flows ? "pulse 2.4s ease-in-out infinite" : undefined,
          })}
          r={RADIUS}
        />
        <circle
          className={css({
            fill: "card",
            stroke: "currentColor",
            strokeWidth: "3",
            strokeDasharray: lost ? "5 4" : undefined,
          })}
          r={RADIUS}
        />
        {icons.get(id.split(" ")[0] ?? "") ?? (
          <text className={css({ fill: "text", fontSize: "11px", fontWeight: "700" })} y={4}>
            {short(version)}
          </text>
        )}
        <text className={css({ fill: "text", fontWeight: "600" })} y={38}>
          {name}
        </text>
        <text className={css({ fill: "currentColor", fontWeight: "600" })} y={52}>
          {look.label}
        </text>
        <text
          className={css({
            fill: "sub",
            fontSize: "9.5px",
            stroke: "bg",
            strokeWidth: "3",
            paintOrder: "stroke",
          })}
          y={65}
        >
          {note}
        </text>
        {count && (
          <g transform="translate(17 -17)">
            <Pill
              value={counted(count)}
              box={css({ fill: "card", stroke: "currentColor", strokeWidth: "2" })}
              label={css({ fill: "currentColor" })}
            />
          </g>
        )}
      </svg>
    </>
  );
}

const stroke = css({
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round",
  '@supports (d: path("M0 0"))': { transition: "d 0.9s ease-in-out" },
});

function Link({ data, markerEnd, ...ends }: EdgeProps<LinkEdge>) {
  const [path] = getBezierPath(ends);
  if (!data) return null;
  const { tone, flows } = data.look;
  const moves = flows && !data.plain;
  return (
    <g className={cx(toned({ tone }), css({ animation: "appear 0.9s ease-in-out" }))}>
      <path
        className={cx(
          stroke,
          css({
            strokeWidth: "2",
            strokeOpacity: moves ? "0.35" : "0.8",
            strokeDasharray: flows ? undefined : data.plain ? "2 4" : "2 6",
          }),
        )}
        d={path}
        markerEnd={markerEnd}
      />
      {moves && (
        <path
          className={cx(
            stroke,
            css({
              strokeWidth: "4",
              strokeDasharray: "0.1 17.9",
              animation: "flow 1.1s linear infinite",
            }),
          )}
          d={path}
        />
      )}
    </g>
  );
}

const nodeTypes = { process: Circle, queue: Queue };
const edgeTypes = { link: Link };

export function toNodes(list: Process[]): ProcessNode[] {
  return list.map((process) => ({
    id: process.id,
    type: process.waiting ? "queue" : "process",
    position: { x: process.x - RADIUS, y: process.y - RADIUS },
    width: SIZE,
    height: SIZE,
    measured: { width: SIZE, height: SIZE },
    handles: handles(process.waiting ? widthOf(counted(process.waiting)) / 2 : RADIUS),
    data: { process },
  }));
}

export function toEdges(list: Process[]): LinkEdge[] {
  return list.flatMap(({ id, link }) =>
    link
      ? {
          id,
          type: "link",
          source: link.from,
          target: id,
          data: { look: link.look, plain: link.plain },
          markerEnd: link.plain
            ? undefined
            : {
                type: MarkerType.Arrow,
                color: token.var(`colors.${link.look.tone}`),
                strokeWidth: 1.6,
              },
        }
      : [],
  );
}

function Flow({ list, bottom }: { list: Process[]; bottom: number }) {
  const nodes = useMemo(() => toNodes(list), [list]);
  const edges = useMemo(() => toEdges(list), [list]);
  const width = useViewportStore((s) => s.width);
  const height = useViewportStore((s) => s.height);
  return (
    <ReactFlow
      aria-label="プロセスのつながり"
      className={css({
        "--xy-background-color": "{colors.bg}",
        "--xy-background-pattern-color": "{colors.line}",
        borderRadius: "0.5rem",
        "& .react-flow__handle": {
          visibility: "hidden",
          right: "auto",
          width: "0",
          height: "0",
          minWidth: "0",
          minHeight: "0",
          border: "none",
          transform: "none",
        },
        "& .react-flow__pane": { touchAction: "auto" },
        '@supports (d: path("M0 0"))': {
          "& .react-flow__node": { transition: "transform 0.9s ease-in-out" },
        },
      })}
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      viewport={getViewportForBounds(
        { x: 0, y: 0, width: WIDTH, height: bottom },
        width,
        height,
        ZOOM.min,
        ZOOM.max,
        0,
      )}
      minZoom={ZOOM.min}
      maxZoom={ZOOM.max}
      attributionPosition="bottom-left"
      nodesDraggable={false}
      nodesConnectable={false}
      nodesFocusable={false}
      edgesFocusable={false}
      elementsSelectable={false}
      disableKeyboardA11y
      panOnDrag={false}
      zoomOnScroll={false}
      zoomOnPinch={false}
      zoomOnDoubleClick={false}
      preventScrolling={false}
    >
      <Background gap={16} size={1.6} />
    </ReactFlow>
  );
}

function List({ list }: { list: Process[] }) {
  return (
    <ul>
      {list.map((process) => (
        <li key={process.id} className={css({ py: "0.25rem", overflowWrap: "anywhere" })}>
          {summary(process)}
        </li>
      ))}
    </ul>
  );
}

export function Diagram({ list }: { list: Process[] }) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const bottom = heightOf(list);
  return (
    <div
      style={hydrated ? { aspectRatio: `${WIDTH} / ${bottom}` } : undefined}
      className={css({
        aspectRatio: "320 / 256",
        _motionReduce: { "& *": { animation: "none!", transition: "none!" } },
      })}
    >
      {hydrated ? (
        <ReactFlowProvider>
          <Flow list={list} bottom={bottom} />
        </ReactFlowProvider>
      ) : (
        <List list={list} />
      )}
    </div>
  );
}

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

const RADIUS = 28;
const SIZE = RADIUS * 2;
const HANDLE = { y: RADIUS, width: 0, height: 0 };
const HANDLES = [
  { ...HANDLE, type: "target" as const, position: Position.Left, x: -5 },
  { ...HANDLE, type: "source" as const, position: Position.Right, x: SIZE + 3 },
];
const BOUNDS = { x: 0, y: 0, width: 320, height: 240 };
const ZOOM = { min: 0.1, max: 4 };

type ProcessNode = Node<{ process: Process }, "process">;
type LinkEdge = Edge<{ look: Look; watches?: boolean }, "link">;

const subscribe = () => () => {};
const short = (v: string) => (v.length > 9 ? `${v.slice(0, 8)}…` : v);
const summary = ({ name, version, look, note, waiting, todo }: Process) =>
  [name, version, look.label, todo, note, waiting ? `順番待ち ${waiting} 件` : ""]
    .filter(Boolean)
    .join(" ");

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

function Badge({ count }: { count: number }) {
  const value = count > 99 ? "99+" : String(count);
  const width = 12 + value.length * 6;
  return (
    <g transform="translate(20 -20)">
      <rect
        className={css({ fill: "info", stroke: "bg", strokeWidth: "2" })}
        x={-width / 2}
        y={-9}
        width={width}
        height={18}
        rx={9}
      />
      <text className={css({ fill: "card", fontWeight: "700" })} y={4}>
        {value}
      </text>
    </g>
  );
}

function Circle({ data: { process } }: NodeProps<ProcessNode>) {
  const { name, version, look, note, waiting, todo } = process;
  const lost = look.tone === "quiet" || look.tone === "bad";
  return (
    <>
      {HANDLES.map(({ type, position, x, y }) => (
        <Handle key={type} type={type} position={position} style={{ left: x, top: y }} />
      ))}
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
        {version === undefined ? (
          <Eye />
        ) : (
          <text className={css({ fill: "text", fontSize: "12px", fontWeight: "700" })} y={4}>
            {short(version)}
          </text>
        )}
        <text className={css({ fill: "text", fontWeight: "600" })} y={43}>
          {name}
        </text>
        <text className={css({ fill: "currentColor", fontWeight: "600" })} y={57}>
          {look.label}
        </text>
        {todo && (
          <text className={css({ fill: "warn", fontWeight: "600" })} y={71}>
            {todo}
          </text>
        )}
        <text className={css({ fill: "sub", fontSize: "9.5px" })} y={todo ? 84 : 70}>
          {note}
        </text>
        {waiting ? <Badge count={waiting} /> : null}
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
  const moves = flows && !data.watches;
  return (
    <g className={cx(toned({ tone }), css({ animation: "appear 0.9s ease-in-out" }))}>
      <path
        className={cx(
          stroke,
          css({
            strokeWidth: "2",
            strokeOpacity: moves ? "0.35" : "0.8",
            strokeDasharray: flows ? undefined : "2 6",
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

const nodeTypes = { process: Circle };
const edgeTypes = { link: Link };

export function toNodes(list: Process[]): ProcessNode[] {
  return list.map((process) => ({
    id: process.id,
    type: "process",
    position: { x: process.x - RADIUS, y: process.y - RADIUS },
    width: SIZE,
    height: SIZE,
    measured: { width: SIZE, height: SIZE },
    handles: HANDLES,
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
          data: { look: link.look, watches: link.watches },
          markerEnd: link.watches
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

function Flow({ list }: { list: Process[] }) {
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
      viewport={getViewportForBounds(BOUNDS, width, height, ZOOM.min, ZOOM.max, 0)}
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
  return (
    <div
      className={css({
        aspectRatio: "320 / 240",
        _motionReduce: { "& *": { animation: "none!", transition: "none!" } },
      })}
    >
      {hydrated ? (
        <ReactFlowProvider>
          <Flow list={list} />
        </ReactFlowProvider>
      ) : (
        <List list={list} />
      )}
    </div>
  );
}

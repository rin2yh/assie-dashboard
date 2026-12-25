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
import type { Look, Process } from "./processes";

const RADIUS = 28;
const SIZE = RADIUS * 2;
const HANDLE = { y: RADIUS, width: 0, height: 0 };
const HANDLES = [
  { ...HANDLE, type: "target" as const, position: Position.Left, x: -5 },
  { ...HANDLE, type: "source" as const, position: Position.Right, x: SIZE + 3 },
];
const BOUNDS = { x: 0, y: 0, width: 320, height: 228 };
const ZOOM = { min: 0.1, max: 4 };

type ProcessNode = Node<{ process: Process }, "process">;
type LinkEdge = Edge<{ look: Look }, "link">;

const subscribe = () => () => {};
const short = (v: string) => (v.length > 9 ? `${v.slice(0, 8)}…` : v);
const tone = (look: Look) => `${look.tone}${look.flows ? " live" : ""}`;
const summary = ({ name, version, look, note }: Process) =>
  [name, version, look.label, note].filter(Boolean).join(" ");

function Eye() {
  return (
    <>
      <path className="eye" d="M-13 0Q0 -14 13 0Q0 14 -13 0Z" />
      <circle className="pupil" r="4" />
    </>
  );
}

function Circle({ data: { process } }: NodeProps<ProcessNode>) {
  const { name, version, look, note } = process;
  return (
    <>
      <Handle type="target" position={Position.Left} />
      <svg
        className={`node ${tone(look)}`}
        width={SIZE}
        height={SIZE}
        viewBox={`${-RADIUS} ${-RADIUS} ${SIZE} ${SIZE}`}
      >
        <title>{summary(process)}</title>
        <circle className="halo" r={RADIUS} />
        <circle className="ring" r={RADIUS} />
        {version === undefined ? (
          <Eye />
        ) : (
          <text className="version" y={4}>
            {short(version)}
          </text>
        )}
        <text className="name" y={43}>
          {name}
        </text>
        <text className="label" y={57}>
          {look.label}
        </text>
        <text className="note" y={70}>
          {note}
        </text>
      </svg>
      <Handle type="source" position={Position.Right} />
    </>
  );
}

function Link({ data, markerEnd, ...ends }: EdgeProps<LinkEdge>) {
  const [path] = getBezierPath(ends);
  return (
    <g className={`edge ${data ? tone(data.look) : ""}`}>
      <path className="line" d={path} markerEnd={markerEnd} />
      <path className="flow" d={path} />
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
          data: { look: link.look },
          markerEnd: {
            type: MarkerType.Arrow,
            color: `var(--${link.look.tone})`,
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
        <li key={process.id}>{summary(process)}</li>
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
    <div className="diagram">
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

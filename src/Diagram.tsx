import {
  type Edge,
  getNodesBounds,
  getViewportForBounds,
  MarkerType,
  type Node,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useViewportStore,
} from "@xyflow/react";
import { useMemo, useSyncExternalStore } from "react";
import type { Process } from "./processes";

const SIZE = { width: 104, height: 88 };
const COLUMN = 136;
const ROW = 108;
const ZOOM = { min: 0.5, max: 1.2 };
const PADDING = 0.04;

const subscribe = () => () => {};

function Card({ name, version, look, note }: Process) {
  return (
    <>
      <strong>{name}</strong>
      {version && <span title={version}>{version}</span>}
      <em>{look.label}</em>
      {note && <small>{note}</small>}
    </>
  );
}

export function toNodes(list: Process[]): Node[] {
  return list.map((process) => ({
    id: process.id,
    type: process.link ? (process.id === "parent" ? "default" : "output") : "input",
    position: { x: process.column * COLUMN, y: process.row * ROW },
    ...SIZE,
    sourcePosition: Position.Right,
    targetPosition: Position.Left,
    className: process.look.tone,
    data: { label: <Card {...process} /> },
  }));
}

export function toEdges(list: Process[]): Edge[] {
  return list.flatMap(({ id, link }) =>
    link
      ? {
          id,
          source: link.from,
          target: id,
          className: link.look.tone,
          animated: Boolean(link.look.flows),
          markerEnd: { type: MarkerType.Arrow, color: `var(--${link.look.tone})` },
        }
      : [],
  );
}

function Flow({ list }: { list: Process[] }) {
  const nodes = useMemo(() => toNodes(list), [list]);
  const edges = useMemo(() => toEdges(list), [list]);
  const width = useViewportStore((s) => s.width);
  const height = useViewportStore((s) => s.height);
  const bounds = getNodesBounds(nodes);
  return (
    <ReactFlow
      aria-label="プロセスのつながり"
      nodes={nodes}
      edges={edges}
      viewport={getViewportForBounds(bounds, width, height, ZOOM.min, ZOOM.max, PADDING)}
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
    />
  );
}

function List({ list }: { list: Process[] }) {
  return (
    <ul>
      {list.map(({ id, name, version, look, note }) => (
        <li key={id}>{[name, version, look.label, note].filter(Boolean).join(" ")}</li>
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

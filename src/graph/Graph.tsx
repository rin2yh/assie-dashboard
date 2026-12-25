import { AnimatePresence, domAnimation, LazyMotion, useIsPresent } from "motion/react";
import * as m from "motion/react-m";
import { useRef, useState } from "react";
import { type Part, type Point, RADIUS } from "./arrange";
import { open, recast } from "./cast";
import { useFade, useHydrated, usePace, useTransform } from "./motion";

const SMALL = 0.2;
const GONE = { opacity: 0 };

const short = (v: string) => (v.length > 9 ? `${v.slice(0, 8)}…` : v);
const live = (flows: boolean | undefined) => (flows ? " live" : "");
const place = ({ x, y }: Point, scale: number) => `translate(${x} ${y}) scale(${scale})`;

function Label({ className, y, value }: { className: string; y: number; value: string }) {
  return (
    <m.text key={value} className={className} y={y} {...useFade()}>
      {value}
    </m.text>
  );
}

function Eye() {
  return (
    <>
      <path className="eye" d="M-13 0Q0 -14 13 0Q0 14 -13 0Z" />
      <circle className="pupil" r="4" />
    </>
  );
}

function Node({ part }: { part: Part }) {
  const { name, version, look, note = "", link } = part;
  const ref = useRef<SVGGElement>(null);
  const hydrated = useHydrated();
  const present = useIsPresent();
  const to = place(part, present ? 1 : SMALL);
  const transform = useTransform(ref, to, hydrated && link ? place(link.from, SMALL) : to);
  return (
    <m.g className={`node ${look.tone}${live(look.flows)}`} exit={GONE} {...useFade()}>
      <g ref={ref} transform={transform}>
        <title>{[name, version, look.label, note].filter(Boolean).join(" ")}</title>
        <circle className="halo" r={RADIUS} />
        <circle className="ring" r={RADIUS} />
        {version === undefined ? (
          <Eye />
        ) : (
          <Label className="version" y={4} value={short(version)} />
        )}
        <Label className="name" y={43} value={name} />
        <Label className="label" y={57} value={look.label} />
        <Label className="note" y={70} value={note} />
      </g>
    </m.g>
  );
}

export function edgePaths(from: Point, to: Point): { line: string; tip: string } {
  const bend = (from.x + to.x) / 2;
  return {
    line: `M${from.x} ${from.y}C${bend} ${from.y} ${bend} ${to.y} ${to.x} ${to.y}`,
    tip: `M${to.x - 5} ${to.y - 5}L${to.x + 1} ${to.y}L${to.x - 5} ${to.y + 5}`,
  };
}

function Edge({ part, link }: { part: Point; link: NonNullable<Part["link"]> }) {
  const { look } = link;
  const from = { x: link.from.x + RADIUS + 3, y: link.from.y };
  const start = edgePaths(from, from);
  const { line, tip } = edgePaths(from, { x: part.x - RADIUS - 5, y: part.y });
  const hydrated = useHydrated();
  const transition = usePace();
  const draw = (d: string, first: string) => ({
    initial: hydrated && { d: first },
    animate: { d },
    transition,
  });
  return (
    <m.g className={`edge ${look.tone}${live(look.flows)}`} exit={GONE} {...useFade()}>
      <m.path className="line" {...draw(line, start.line)} />
      <m.path className="flow" {...draw(line, start.line)} />
      <m.path className="tip" {...draw(tip, start.tip)} />
    </m.g>
  );
}

export function Graph({ parts }: { parts: Part[] }) {
  const [cast, setCast] = useState(() => open(parts));
  if (cast.parts !== parts) setCast(recast(cast, parts));
  return (
    <svg className="graph" viewBox="0 0 320 228" role="group" aria-label="プロセスのつながり">
      <defs>
        <pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="8" cy="8" r=".8" />
        </pattern>
      </defs>
      <rect className="canvas" width="320" height="228" rx="8" />
      <rect width="320" height="228" rx="8" fill="url(#dots)" />
      <LazyMotion features={domAnimation} strict>
        <g>
          <AnimatePresence>
            {parts.map(
              (part) =>
                part.link && <Edge key={cast.ids.get(part.role)} part={part} link={part.link} />,
            )}
          </AnimatePresence>
        </g>
        <g>
          <AnimatePresence>
            {parts.map((part) => (
              <Node key={cast.ids.get(part.role)} part={part} />
            ))}
          </AnimatePresence>
        </g>
      </LazyMotion>
    </svg>
  );
}

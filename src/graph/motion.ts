import { animate, attrEffect, type Transition } from "motion";
import { useMotionValue } from "motion/react";
import { type RefObject, useLayoutEffect, useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};

const calm = () => matchMedia("(prefers-reduced-motion: reduce)");

function onCalmChange(notify: () => void) {
  const query = calm();
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

export function usePace(): Transition {
  const reduced = useSyncExternalStore(
    onCalmChange,
    () => calm().matches,
    () => false,
  );
  return { duration: reduced ? 0 : 0.9, ease: "easeInOut" };
}

export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}

export function useFade() {
  const hydrated = useHydrated();
  return {
    initial: hydrated && { opacity: 0 },
    animate: hydrated ? { opacity: 1 } : undefined,
    transition: usePace(),
  };
}

export function useTransform(ref: RefObject<Element | null>, to: string, start: string): string {
  const [first] = useState(start);
  const value = useMotionValue(first);
  const { duration, ease } = usePace();
  useLayoutEffect(() => {
    if (ref.current) return attrEffect(ref.current, { transform: value });
  }, [ref, value]);
  useLayoutEffect(() => {
    if (value.get() === to) return;
    const playing = animate(value, to, { duration, ease });
    return () => playing.stop();
  }, [value, to, duration, ease]);
  return first;
}

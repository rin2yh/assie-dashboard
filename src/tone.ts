import { cva } from "../styled-system/css";

export type Tone = "good" | "warn" | "bad" | "quiet" | "info" | "ask";

export const toned = cva({
  base: { transition: "color 0.9s ease-in-out" },
  variants: {
    tone: {
      good: { color: "good" },
      warn: { color: "warn" },
      bad: { color: "bad" },
      quiet: { color: "quiet" },
      info: { color: "info" },
      ask: { color: "ask" },
    },
  },
});

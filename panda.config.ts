import { defineConfig } from "@pandacss/dev";

const color = (base: string, dark: string) => ({ value: { base, _osDark: dark } });

export default defineConfig({
  presets: ["@pandacss/preset-base"],
  preflight: true,
  include: ["./src/**/*.tsx", "./src/tone.ts"],
  outdir: "styled-system",
  globalCss: {
    html: { colorScheme: "light dark" },
    body: {
      bg: "bg",
      color: "text",
      fontFamily: "system-ui, sans-serif",
      fontSize: "16px",
      lineHeight: "1.6",
    },
  },
  theme: {
    semanticTokens: {
      colors: {
        bg: color("#f6f7f8", "#14171a"),
        card: color("#fff", "#1e2226"),
        text: color("#1b1f23", "#eceff1"),
        sub: color("#5b6570", "#a3adb7"),
        line: color("#e1e5e9", "#30363c"),
        good: color("#187741", "#5fcf8c"),
        warn: color("#8a5a00", "#f0b849"),
        bad: color("#b3261e", "#ff8a80"),
        quiet: color("#5b6570", "#a3adb7"),
        info: color("#1f5fbf", "#8ab4ff"),
        ask: color("#8e2fb5", "#dc9bff"),
      },
    },
    keyframes: {
      enter: { from: { opacity: "0", transform: "scale(0.2)" } },
      appear: { from: { opacity: "0" } },
      flow: { from: { strokeDashoffset: "18" }, to: { strokeDashoffset: "0" } },
      pulse: { "50%": { transform: "scale(1.05)", opacity: "0.3" } },
    },
  },
});

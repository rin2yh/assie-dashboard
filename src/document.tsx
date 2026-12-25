import { renderToString } from "react-dom/server";
import { css } from "../styled-system/css";
import { App } from "./App";
import type { ClientFile } from "./handler";
import type { Snapshot } from "./report";

export const page = css({ colorScheme: "light dark" });
export const body = css({
  bg: "bg",
  color: "text",
  fontFamily: "system-ui, sans-serif",
  fontSize: "16px",
  lineHeight: "1.6",
});

const tag = ({ path }: ClientFile) =>
  path.endsWith(".css")
    ? `<link rel="stylesheet" href="${path}">`
    : `<script type="module" src="${path}"></script>`;

export function document(snapshot: Snapshot, client: ClientFile[]): string {
  const data = JSON.stringify(snapshot).replaceAll("<", "\\u003c");
  return `<!doctype html>
<html lang="ja" class="${page}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><noscript><meta http-equiv="refresh" content="60"></noscript><title>assie の様子</title>${client.map(tag).join("")}</head>
<body class="${body}"><div id="root">${renderToString(<App snapshot={snapshot} stale={false} />)}</div><script type="application/json" id="snapshot">${data}</script></body></html>`;
}

import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { methodNotAllowed } from "hono/method-not-allowed";
import { secureHeaders } from "hono/secure-headers";
import { document } from "./document";
import { type Entry, fillStored, parseReport, type Snapshot } from "./report";

const MAX_BODY = 32 * 1024;
const FRESH = "no-store, no-transform";
const FOREVER = "private, max-age=31536000, immutable";

export interface ClientFile {
  path: string;
  type: string;
  body: string;
}

export interface Context {
  latest: {
    put(entry: Entry): Promise<void>;
    get(): Promise<Entry | undefined>;
  };
  access: unknown;
  client: ClientFile[];
  now: number;
}

async function snapshot({ latest, client, now }: Context): Promise<Snapshot> {
  const stored = await latest.get();
  const entry = stored ? fillStored(stored) : null;
  return { build: client.map((f) => f.path).join(" "), now, entry };
}

const app = new Hono<{ Bindings: Context }>();

app.onError((error) => {
  throw error;
});
app.notFound((c) => c.text("ありません", 404));

app.use(
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'none'"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'"],
      styleSrc: ["'self'"],
      baseUri: ["'none'"],
      formAction: ["'none'"],
      frameAncestors: ["'none'"],
    },
    strictTransportSecurity: false,
    xFrameOptions: "DENY",
  }),
);
app.use(async (c, next) => {
  c.header("Cache-Control", FRESH);
  if (!c.env.access) return c.text("Cloudflare Access を通っていません", 403);
  return next();
});
app.use(
  methodNotAllowed({
    app,
    onMethodNotAllowed: (c, methods) =>
      c.text("使えないメソッドです", 405, { Allow: methods.join(", ") }),
  }),
);

app.get("/", async (c) => c.html(document(await snapshot(c.env), c.env.client)));

app.post(
  "/",
  bodyLimit({ maxSize: MAX_BODY, onError: (c) => c.text("大きすぎます", 413) }),
  async (c) => {
    if (c.req.header("Content-Type") !== "application/json") {
      return c.text("application/json で送ってください", 415);
    }
    const report = parseReport(await c.req.text());
    if (!report) return c.text("読めない状態です", 400);
    await c.env.latest.put({ receivedAt: c.env.now, report });
    return c.body(null, 204);
  },
);

app.get("/latest", async (c) => c.json(await snapshot(c.env)));

app.get("/:file{client-.+}", (c) => {
  const file = c.env.client.find((f) => f.path === c.req.path);
  if (!file) return c.notFound();
  return c.body(file.body, 200, { "Cache-Control": FOREVER, "Content-Type": file.type });
});

export async function handle(request: Request, context: Context): Promise<Response> {
  return app.fetch(request, context);
}

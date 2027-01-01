import { fetchHandler } from "@hiyocord/discord-interaction-client";
import { nexusVerifyMiddleware } from "@hiyocord/hiyocord-nexus-core";
import { Hono } from "hono";
import type { Env } from "./env";
import { resolver } from "./register";

const handler = fetchHandler(resolver);
const app = new Hono<{ Bindings: Env }>();

const isDatabaseReady = (db: Env["DB"]) =>
  db.prepare("SELECT last_init_at FROM auth_setting LIMIT 1").all().then(
    () => true,
    () => false,
  );

// updaterが、新しいバージョンに切り替える前に呼び出す
app.get("/health", async (c) => {
  const ok = Boolean(c.env.NEXUS_PUBLIC_KEY) && (await isDatabaseReady(c.env.DB));
  return c.json({ ok, version_id: c.env.CF_VERSION_METADATA?.id }, ok ? 200 : 503);
});

app.use("/interactions", nexusVerifyMiddleware);
app.post("/interactions", (c) => handler.fetch(c.req.raw, c.env, c.executionCtx));

export default app;

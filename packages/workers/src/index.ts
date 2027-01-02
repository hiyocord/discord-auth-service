import { fetchHandler } from "@hiyocord/discord-interaction-client";
import { nexusVerifyMiddleware } from "@hiyocord/hiyocord-nexus-core";
import { Hono, type MiddlewareHandler } from "hono";
import type { Env } from "./env";
import { resolver } from "./register";
import { isDatabaseReady } from "./repository";
import web from "./web";

const handler = fetchHandler(resolver);
const app = new Hono<{ Bindings: Env }>();

const isConfigured = (env: Env) =>
  Boolean(env.NEXUS_PUBLIC_KEY && env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY);

// updaterが、新しいバージョンに切り替える前に呼び出す
app.get("/health", async (c) => {
  const ok = isConfigured(c.env) && (await isDatabaseReady(c.env.DB));
  return c.json({ ok, version_id: c.env.CF_VERSION_METADATA?.id }, ok ? 200 : 503);
});

// hiyocord-nexus-coreはHono 4の型を使っているため、このサービスが使うHono 5の型に合わせる。動作には互換性がある
app.use("/interactions", nexusVerifyMiddleware as unknown as MiddlewareHandler<{ Bindings: Env }>);
app.post("/interactions", (c) => handler.fetch(c.req.raw, c.env, c.executionCtx));

app.route("/auth", web);

export default app;

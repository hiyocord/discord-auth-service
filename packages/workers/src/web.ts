import type { IncomingRequestCfProperties } from "@cloudflare/workers-types";
import { type Context, Hono } from "hono";
import { html } from "hono/html";
import { NONCE, secureHeaders, type SecureHeadersVariables } from "hono/secure-headers";
import { findBlock } from "./block-list";
import { addRole, sendLog } from "./discord";
import type { Env } from "./env";
import { isTor, parseAddress, toNetwork } from "./ip";
import { type AuthRequest, consumeRequest, findSetting, isValidRequest, recordUnlessDuplicated } from "./repository";
import { verifyTurnstile } from "./turnstile";

type AppEnv = { Bindings: Env; Variables: SecureHeadersVariables };
type Status = 200 | 400 | 403 | 500;

const TURNSTILE = "https://challenges.cloudflare.com";
const EXPIRED = "URLが無効か、有効期限が切れています。Discordで認証ボタンを押し直してください。";

const render = (c: Context<AppEnv>, body: unknown, status: Status) =>
  c.html(
    html`<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>Discord認証</title>
    <style nonce="${c.get("secureHeadersNonce")}">
      :root { color-scheme: light dark; font-family: system-ui, sans-serif; }
      main { max-width: 22rem; margin: 20vh auto 0; padding: 0 1rem; text-align: center; }
    </style>
  </head>
  <body><main><h1>Discord認証</h1>${body}</main></body>
</html>`,
    status,
  );

const message = (c: Context<AppEnv>, text: string, status: Status) => render(c, html`<p>${text}</p>`, status);

const web = new Hono<AppEnv>();

web.use(
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'none'"],
      scriptSrc: [NONCE, TURNSTILE],
      frameSrc: [TURNSTILE],
      styleSrc: [NONCE],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      baseUri: ["'none'"],
    },
    referrerPolicy: "strict-origin",
  }),
  async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  },
);

web.get("/", async (c) => {
  const token = c.req.query("token") ?? "";
  if (!(await isValidRequest(c.env.DB, token))) return message(c, EXPIRED, 400);
  return render(
    c,
    html`<form method="post" action="/auth">
      <p>確認が完了すると、自動で認証します。</p>
      <input type="hidden" name="token" value="${token}">
      <div class="cf-turnstile" data-sitekey="${c.env.TURNSTILE_SITE_KEY}" data-callback="onVerified"></div>
    </form>
    <script nonce="${c.get("secureHeadersNonce")}">
      function onVerified() { document.querySelector("form").submit(); }
    </script>
    <script nonce="${c.get("secureHeadersNonce")}" src="${TURNSTILE}/turnstile/v0/api.js" async defer></script>`,
    200,
  );
});

web.post("/", async (c) => {
  const body = await c.req.parseBody();
  const read = (name: string) => (typeof body[name] === "string" ? body[name] : "");
  const token = read("token");
  const ip = c.req.header("CF-Connecting-IP");
  if (!ip || !(await isValidRequest(c.env.DB, token))) return message(c, EXPIRED, 400);
  if (!(await verifyTurnstile(c.env.TURNSTILE_SECRET_KEY, read("cf-turnstile-response"), ip))) {
    return message(c, "確認が完了していません。前のページに戻り、再読み込みしてからやり直してください。", 400);
  }

  // 以降の処理とログの送信は、URLごとに1回だけ行う
  const request = await consumeRequest(c.env.DB, token);
  const setting = request && (await findSetting(c.env.DB, request.guild_id));
  if (!setting) return message(c, EXPIRED, 400);

  const failure = await authenticate(c, request, setting.role_id, ip);
  c.executionCtx.waitUntil(sendLog(c.env, setting, request, ip, failure?.log));
  return failure
    ? message(c, failure.text, failure.status)
    : message(c, "認証が完了しました。このページを閉じて、Discordに戻ってください。", 200);
});

/** @returns 失敗した場合は、参加者に表示する文と、ログに記録する理由 */
async function authenticate(
  c: Context<AppEnv>,
  request: AuthRequest,
  roleId: string,
  ip: string,
): Promise<{ text: string; log: string; status: Status } | undefined> {
  const cf = c.req.raw.cf as Partial<IncomingRequestCfProperties> | undefined;
  const block = isTor(cf?.country) ? { target: "Tor", name: "" } : await findBlock(c.env.DB, request.guild_id, cf?.asn, parseAddress(ip));
  if (block) {
    return {
      text: "VPNやプロキシからは認証できません。無効にしてから、Discordで認証ボタンを押し直してください。",
      log: `拒否の対象からのアクセス: ${block.target} ${block.name}(接続元: AS${cf?.asn} ${cf?.asOrganization ?? ""})`,
      status: 403,
    };
  }
  const duplicated = await recordUnlessDuplicated(c.env.DB, toNetwork(ip), request);
  if (duplicated) {
    return {
      text: "同じネットワークから、別のアカウントが認証しています。心当たりがない場合は、サーバーの管理者に連絡してください。",
      log: `同じIPアドレスで認証したアカウントがある: <@${duplicated}> (${duplicated})`,
      status: 403,
    };
  }
  if (!(await addRole(c.env, request, roleId))) {
    return {
      text: "ロールを付与できませんでした。サーバーの管理者に連絡してください。",
      log: "ロールを付与できない。Botに「ロールの管理」の権限があり、Botのロールが付与するロールより上にあるか確認してください",
      status: 500,
    };
  }
}

export default web;

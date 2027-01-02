/** 設定から認証までの流れを、nexusの代わりのサーバーと、Turnstileのテスト用のキーを使って確認する */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import type { Nexus, Scenario } from "@hiyocord/hiyocord-nexus-cli/scenario";

// https://developers.cloudflare.com/turnstile/troubleshooting/testing/
export const inputs = {
  TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
  TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
};
const TURNSTILE_RESPONSE = "XXXX.DUMMY.TOKEN.XXXX";

const GUILD = "10";
const ROLE = "20";
const ADMINISTRATOR = "8";

interface Call {
  method: string;
  path: string;
  body: unknown;
}

interface FakeNexus extends Nexus {
  /** API proxyへのリクエスト */
  calls: Call[];
  state: { roleStatus: number };
}

interface MemberOptions {
  roles?: string[];
  permissions?: string;
}

/** 応答のうち、確認に使う項目 */
interface MessageData {
  content: string;
  flags?: number;
  components: { components: { custom_id: string }[] }[];
}

/** API proxyへのリクエストを記録する */
export async function startNexus(): Promise<FakeNexus> {
  const calls: Call[] = [];
  const state = { roleStatus: 204 };
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    calls.push({ method: req.method ?? "", path: (req.url ?? "").replace("/proxy/discord/api/v10", ""), body: body && JSON.parse(body) });
    res.writeHead(req.method === "PUT" ? state.roleStatus : 200, { "content-type": "application/json" });
    res.end(req.method === "PUT" ? undefined : "{}");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, calls, state, close: () => void server.close() };
}

export const run: Scenario<FakeNexus>["run"] = async ({ interact, request, nexus }) => {
  assert.ok(nexus);
  const member = (id: string, { roles = [], permissions = "0" }: MemberOptions = {}) => ({
    user: { id, username: `user${id}`, discriminator: "0", global_name: null, avatar: null }, roles, permissions,
  });
  const base = { id: "1", application_id: "1", token: "x", version: 1, guild_id: GUILD, channel_id: "1", locale: "ja", entitlements: [] };
  const send = async (interaction: object) => {
    const res = await interact({ ...base, ...interaction });
    assert.equal(res.status, 200);
    return ((await res.json()) as { data: MessageData }).data;
  };
  const init = (permissions: string, role = ROLE) =>
    send({
      type: 2,
      member: member("1", { permissions }),
      data: {
        id: "1", name: "auth-init", type: 1,
        options: [{ type: 8, name: "role", value: role }, { type: 7, name: "success", value: "30" }, { type: 7, name: "error", value: "31" }],
        resolved: { roles: { [role]: { id: role, managed: false } } },
      },
    });
  const click = (id: string, options?: MemberOptions) =>
    send({ type: 3, member: member(id, options), message: {}, data: { component_type: 2, custom_id: "auth-button" } });
  const issue = async (id: string) => {
    const { content, flags } = await click(id);
    assert.equal(flags, 64, "URLが本人以外にも表示される");
    return new URL(/https?:\S+/.exec(content)?.[0] ?? "");
  };
  const verify = async (url: URL, response = TURNSTILE_RESPONSE) => {
    const body = new URLSearchParams({ token: url.searchParams.get("token") ?? "", "cf-turnstile-response": response });
    return (await request(url.pathname, { method: "POST", body })).status;
  };
  /** ログは応答の後に送信される */
  const takeCalls = async (count: number) => {
    for (let i = 0; i < 50 && nexus.calls.length < count; i++) await new Promise((resolve) => setTimeout(resolve, 100));
    return nexus.calls.splice(0).map(({ method, path }) => `${method} ${path}`);
  };
  const grant = (id: string) => `PUT /guilds/${GUILD}/members/${id}/roles/${ROLE}`;

  assert.match((await click("2")).content, /設定されていません/);
  assert.match((await init("0")).content, /管理者だけ/);
  assert.match((await init(ADMINISTRATOR, GUILD)).content, /付与できません/);
  // 2回目以降の実行では、設定を上書きする
  await init(ADMINISTRATOR, "21");
  const posted = await init(ADMINISTRATOR);
  assert.equal(posted.components[0]?.components[0]?.custom_id, "auth-button");
  assert.match((await click("2", { roles: [ROLE] })).content, /既に認証/);

  const old = await issue("2");
  const url = await issue("2");
  assert.equal((await request(old.pathname + old.search)).status, 400, "古いURLが無効にならない");
  const page = await request(url.pathname + url.search);
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
  assert.match(await page.text(), new RegExp(`data-sitekey="${inputs.TURNSTILE_SITE_KEY}"`));

  assert.equal(await verify(url, ""), 400, "Turnstileを通過していないリクエストを拒否しない");
  assert.deepEqual(nexus.calls, []);

  nexus.state.roleStatus = 403;
  assert.equal(await verify(url), 500);
  assert.deepEqual(await takeCalls(2), [grant("2"), "POST /channels/31/messages"]);
  nexus.state.roleStatus = 204;

  const retry = await issue("2");
  assert.equal(await verify(retry), 200);
  assert.deepEqual(await takeCalls(2), [grant("2"), "POST /channels/30/messages"]);
  assert.equal(await verify(retry), 400, "使用済みのURLが無効にならない");

  assert.equal(await verify(await issue("3")), 403, "同じIPアドレスの別のアカウントを拒否しない");
  assert.deepEqual(await takeCalls(1), ["POST /channels/31/messages"]);
  console.log("認証 OK");
};

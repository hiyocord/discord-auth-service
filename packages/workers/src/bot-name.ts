import { type AlgorithmName, createDiscordApiProxy } from "@hiyocord/hiyocord-nexus-core";
import type { Env } from "./env";

/** nexusのAPI proxyを使えることを確認するために、Botの名前を取得する */
export async function fetchBotName(env: Env) {
  const discord = createDiscordApiProxy(
    `${env.NEXUS_URL}/proxy/discord/api/v10`,
    env.HIYOCORD_PRIVATE_KEY,
    env.HIYOCORD_KEY_ALGORITHM as AlgorithmName,
    { headers: { "X-Hiyocord-Manifest-Id": env.HIYOCORD_MANIFEST_ID } },
  );
  try {
    const { data, response } = await discord.GET("/users/@me", { signal: AbortSignal.timeout(2000) });
    return data ? data.username : `取得失敗(${response.status})`;
  } catch {
    return "取得失敗(接続できません)";
  }
}

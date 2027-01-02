import { type AlgorithmName, createDiscordApiProxy } from "@hiyocord/hiyocord-nexus-core";
import { type APIInteractionGuildMember, PermissionFlagsBits } from "discord-api-types/v10";
import type { Env } from "./env";
import type { AuthRequest, AuthSetting } from "./repository";

const TIMEOUT_MS = 10_000;
const GREEN = 0x00ff00;
const RED = 0xff0000;

/** nexusのマニフェストではコマンドを使える権限を指定できないため、コマンドの中で確認する */
export const isAdministrator = ({ permissions }: APIInteractionGuildMember) =>
  (BigInt(permissions) & PermissionFlagsBits.Administrator) !== 0n;

const createClient = (env: Env) =>
  createDiscordApiProxy(
    `${env.NEXUS_URL}/proxy/discord/api/v10`,
    env.HIYOCORD_PRIVATE_KEY,
    env.HIYOCORD_KEY_ALGORITHM as AlgorithmName,
    { headers: { "X-Hiyocord-Manifest-Id": env.HIYOCORD_MANIFEST_ID } },
  );

/** @returns 付与できたか */
export async function addRole(env: Env, { guild_id, user_id }: AuthRequest, role_id: string) {
  try {
    const { response } = await createClient(env).PUT("/guilds/{guild_id}/members/{user_id}/roles/{role_id}", {
      params: { path: { guild_id, user_id, role_id } },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) console.error(`ロールを付与できません: ${response.status}`);
    return response.ok;
  } catch (e) {
    console.error("ロールを付与できません", e);
    return false;
  }
}

/** 認証の結果を、設定されたチャンネルに送る。送信できなくても認証の結果は変わらない */
export async function sendLog(
  env: Env,
  setting: AuthSetting,
  { user_id, username }: AuthRequest,
  ip: string,
  error?: string,
) {
  const channel_id = error ? setting.error_channel_id : setting.success_channel_id;
  if (!channel_id) return;
  const fields = [
    { name: "ユーザー", value: `<@${user_id}> \`${username}\`` },
    { name: "ユーザーID", value: user_id },
    { name: "IPアドレス", value: ip },
    ...(error ? [{ name: "理由", value: error }] : []),
  ];
  const embed = { title: error ? "❌ 認証失敗" : "✅ 認証成功", color: error ? RED : GREEN, fields };
  try {
    const { response } = await createClient(env).POST("/channels/{channel_id}/messages", {
      params: { path: { channel_id } },
      body: { embeds: [embed] },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) console.error(`ログを送信できません: ${response.status}`);
  } catch (e) {
    console.error("ログを送信できません", e);
  }
}

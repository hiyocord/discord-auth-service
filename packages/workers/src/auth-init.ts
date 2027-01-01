import { type ApplicationCommandHandler, createBuilder } from "@hiyocord/discord-interaction-client";
import { MessageFlags } from "discord-api-types/v10";
import { fetchBotName } from "./bot-name";
import type { Env } from "./env";

const SELECT = "SELECT last_init_at FROM auth_setting WHERE guild_id = ?1";
const UPSERT = `
  INSERT INTO auth_setting (guild_id, last_init_at) VALUES (?1, ?2)
  ON CONFLICT (guild_id) DO UPDATE SET init_count = init_count + 1, last_init_at = excluded.last_init_at
  RETURNING init_count
`;

/** D1の読み書きと、API proxyを確認するためのモック。認証の設定は行わない */
export default {
  name: "auth-init",
  description: "D1に保存できることを確認します",
  guildIds: [],
  handle: async (c, { env }) => {
    const { DB } = env as Env;
    const guildId = c.guild_id ?? "dm";
    const previous = await DB.prepare(SELECT).bind(guildId).first<string>("last_init_at");
    const count = await DB.prepare(UPSERT).bind(guildId, new Date().toISOString()).first<number>("init_count");
    const botName = await fetchBotName(env as Env);
    return createBuilder(c)
      .reply()
      .content(`D1に保存しました(このサーバーで${count}回目、前回: ${previous ?? "記録なし"})。\nAPI proxyで取得したBotの名前: ${botName}`)
      .flags(MessageFlags.Ephemeral)
      .build();
  },
} satisfies ApplicationCommandHandler;

import { type ApplicationCommandHandler, createBuilder } from "@hiyocord/discord-interaction-client";
import { MessageFlags } from "discord-api-types/v10";
import type { Env } from "./env";

const UPSERT = `
  INSERT INTO auth_setting (guild_id) VALUES (?1)
  ON CONFLICT (guild_id) DO UPDATE SET init_count = init_count + 1
  RETURNING init_count
`;

/** D1の読み書きを確認するためのモック。認証の設定は行わない */
export default {
  name: "auth-init",
  description: "D1に保存できることを確認します",
  guildIds: [],
  handle: async (c, { env }) => {
    const count = await (env as Env).DB.prepare(UPSERT)
      .bind(c.guild_id ?? "dm")
      .first<number>("init_count");
    return createBuilder(c)
      .reply()
      .content(`D1に保存しました(このサーバーで${count}回目)。`)
      .flags(MessageFlags.Ephemeral)
      .build();
  },
} satisfies ApplicationCommandHandler;

import { createBuilder, type MessageComponentHandler } from "@hiyocord/discord-interaction-client";
import { MessageFlags } from "discord-api-types/v10";
import type { Env } from "./env";
import { createRequest, findSetting, REQUEST_TTL_MINUTES } from "./repository";

/** 参加者ごとに、認証ページのURLを発行する */
export default {
  customId: "auth-button",
  handle: async (c, { request, env }) => {
    const { DB } = env as Env;
    const reply = (content: string) => createBuilder(c).reply().content(content).flags(MessageFlags.Ephemeral).build();

    const setting = c.guild_id ? await findSetting(DB, c.guild_id) : null;
    if (!c.member || !setting) return reply("認証が設定されていません。サーバーの管理者に連絡してください。");
    if (c.member.roles.includes(setting.role_id)) return reply("既に認証されています。");

    const { id: user_id, username } = c.member.user;
    const token = await createRequest(DB, { guild_id: setting.guild_id, user_id, username });
    // nexusは、このサービスの公開URLを指定して呼び出す
    const url = new URL(`/auth?token=${token}`, request.url);
    return reply(`次のURLを開いて認証してください。有効期限は${REQUEST_TTL_MINUTES}分です。ほかの人には共有しないでください。\n${url}`);
  },
} satisfies MessageComponentHandler;

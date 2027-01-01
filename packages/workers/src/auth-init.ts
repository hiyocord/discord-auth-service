import { type ApplicationCommandHandler, createBuilder } from "@hiyocord/discord-interaction-client";
import {
  ApplicationCommandOptionType,
  ApplicationCommandType,
  ButtonStyle,
  ChannelType,
  ComponentType,
  MessageFlags,
  PermissionFlagsBits,
} from "discord-api-types/v10";
import authButton from "./auth-button";
import type { Env } from "./env";
import { saveSetting } from "./repository";

const LOG_CHANNELS: [ChannelType.GuildText, ChannelType.GuildAnnouncement] = [
  ChannelType.GuildText,
  ChannelType.GuildAnnouncement,
];

/** サーバーの認証を設定し、参加者が押すボタンを投稿する */
export default {
  name: "auth-init",
  description: "認証を設定し、認証ボタンを投稿します(管理者のみ)",
  guildIds: [],
  options: [
    { type: ApplicationCommandOptionType.Role, name: "role", description: "認証に成功した参加者に付与するロール", required: true },
    { type: ApplicationCommandOptionType.Channel, name: "success", description: "認証に成功したときのログを送るチャンネル", channel_types: LOG_CHANNELS },
    { type: ApplicationCommandOptionType.Channel, name: "error", description: "認証に失敗したときのログを送るチャンネル", channel_types: LOG_CHANNELS },
  ],
  handle: async (c, { env }) => {
    const reject = (content: string) => createBuilder(c).reply().content(content).flags(MessageFlags.Ephemeral).build();

    if (!c.guild_id || !c.member) return reject("サーバーの中で実行してください。");
    // nexusのマニフェストではコマンドを使える権限を指定できないため、ここで確認する
    if (!(BigInt(c.member.permissions) & PermissionFlagsBits.Administrator)) return reject("サーバーの管理者だけが実行できます。");
    if (c.data.type !== ApplicationCommandType.ChatInput) return reject("対応していないコマンドです。");

    const options = new Map(c.data.options?.map((it) => [it.name, "value" in it ? String(it.value) : undefined]));
    const roleId = options.get("role");
    const role = roleId ? c.data.resolved?.roles?.[roleId] : undefined;
    if (!role || role.managed || role.id === c.guild_id) return reject("このロールは付与できません。別のロールを指定してください。");

    await saveSetting((env as Env).DB, {
      guild_id: c.guild_id,
      role_id: role.id,
      success_channel_id: options.get("success") ?? null,
      error_channel_id: options.get("error") ?? null,
    });
    return createBuilder(c)
      .reply()
      .content("下のボタンを押して認証してください。")
      .components([
        {
          type: ComponentType.ActionRow,
          components: [{ type: ComponentType.Button, style: ButtonStyle.Primary, label: "認証", custom_id: authButton.customId }],
        },
      ])
      .build();
  },
} satisfies ApplicationCommandHandler;

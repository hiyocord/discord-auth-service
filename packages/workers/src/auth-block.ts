import { createBuilder, createSlashCommand } from "@hiyocord/discord-interaction-client";
import {
  type APIApplicationCommandInteractionDataBasicOption,
  ApplicationCommandOptionType,
  MessageFlags,
} from "discord-api-types/v10";
import { addBlocks, listBlocks, removeBlocks } from "./block-list";
import { isAdministrator } from "./discord";
import type { Env } from "./env";
import { parseTarget } from "./ip";
import { findSetting } from "./repository";

/** 1ページの文字数が、embedの上限(4096文字)に収まる件数 */
const PAGE_SIZE = 40;
const NAME_LENGTH = 40;

const TARGET = {
  type: ApplicationCommandOptionType.String,
  name: "target",
  description: "AS番号(AS64496)、IPアドレス、CIDR(192.0.2.0/24)。空白かカンマで区切って複数指定できます",
  required: true,
} as const;

/** 認証を拒否するAS番号とIPアドレスを、サーバーごとに管理する */
export default createSlashCommand<Env>("auth-block", "認証を拒否するAS番号とIPアドレスを管理します(管理者のみ)")
  .option({
    type: ApplicationCommandOptionType.Subcommand,
    name: "add",
    description: "拒否する対象を追加します",
    options: [
      TARGET,
      { type: ApplicationCommandOptionType.String, name: "name", description: "事業者の名前など、一覧とログに表示する説明", max_length: NAME_LENGTH },
    ],
  })
  .option({
    type: ApplicationCommandOptionType.Subcommand,
    name: "remove",
    description: "拒否する対象から外します",
    options: [TARGET],
  })
  .option({
    type: ApplicationCommandOptionType.Subcommand,
    name: "list",
    description: "拒否する対象を表示します",
    options: [{ type: ApplicationCommandOptionType.Integer, name: "page", description: "ページ番号", min_value: 1 }],
  })
  .handler(async (c, { env: { DB } }) => {
    const builder = () => createBuilder(c).reply().flags(MessageFlags.Ephemeral);
    const reply = (content: string) => builder().content(content).build();

    if (!c.guild_id || !c.member) return reply("サーバーの中で実行してください。");
    if (!isAdministrator(c.member)) return reply("サーバーの管理者だけが実行できます。");
    if (!(await findSetting(DB, c.guild_id))) return reply("先に `/auth-init` で認証を設定してください。");

    const subcommand = c.data.options?.[0];
    const options = (subcommand && "options" in subcommand ? subcommand.options : []) as APIApplicationCommandInteractionDataBasicOption[];
    const read = (name: string) => options.find((it) => it.name === name)?.value;

    if (subcommand?.name === "list") {
      const page = Number(read("page") ?? 1);
      const { blocks, total } = await listBlocks(DB, c.guild_id, PAGE_SIZE, (page - 1) * PAGE_SIZE);
      const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
      return builder()
        .embeds([
          {
            title: `認証を拒否する対象(${total}件)`,
            description: blocks.map((it) => `\`${it.target}\` ${it.name}`).join("\n") || "ありません",
            footer: { text: `${page} / ${pages}ページ` },
          },
        ])
        .build();
    }

    const texts = String(read("target") ?? "").split(/[\s,]+/).filter(Boolean);
    const targets = texts.map(parseTarget).filter((it) => it !== undefined);
    const invalid = texts.find((it) => !parseTarget(it));
    if (invalid || targets.length === 0) return reply(`AS番号、IPアドレス、CIDRとして読み取れません: \`${(invalid ?? "").slice(0, 50)}\`\n何も変更していません。`);

    if (subcommand?.name === "remove") {
      const removed = await removeBlocks(DB, c.guild_id, targets);
      return reply(
        removed === targets.length ? `${removed}件を外しました。` : `${removed}件を外しました。指定した${targets.length}件のうち、残りは登録されていません。`,
      );
    }
    await addBlocks(DB, c.guild_id, targets, String(read("name") ?? ""));
    return reply(`${targets.length}件を拒否する対象にしました。`);
  });

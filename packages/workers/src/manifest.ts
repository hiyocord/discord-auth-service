import authButton from "./auth-button";
import { registry } from "./register";

/**
 * 利用者に表示する説明と、nexusに要求する権限。
 * URLや公開鍵は利用者ごとに異なるため、デプロイ時にupdaterが設定する
 */
export default {
  registry,
  service: {
    name: "discord auth",
    description: "サーバーの参加者をTurnstileとIPアドレスで確認し、ロールを付与します",
    permissions: [
      {
        type: "DISCORD_API_SCOPE",
        scopes: {
          "/guilds/:guild_id/members/:user_id/roles/:role_id": ["PUT"],
          "/channels/:channel_id/messages": ["POST"],
        },
      },
    ],
    messageComponentIds: [authButton.metadata.customId],
    modalSubmitIds: [],
  },
};

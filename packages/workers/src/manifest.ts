import { registry } from "./register";

/**
 * 利用者に表示する説明と、nexusに要求する権限。
 * URLや公開鍵は利用者ごとに異なるため、デプロイ時にupdaterが設定する
 */
export default {
  registry,
  service: {
    name: "discord auth (mock)",
    description: "D1とAPI proxyの動作確認用のモックです。認証の機能はありません",
    permissions: [{ type: "DISCORD_API_SCOPE", scopes: { "/users/@me": ["GET"] } }],
    messageComponentIds: [],
    modalSubmitIds: [],
  },
};

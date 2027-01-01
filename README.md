# discord-auth-service

Discordの認証サービスです。**現在は、D1を使うサービスの動作確認用のモックで、認証の機能はありません。**

nexusの管理画面の「サービスを追加」に、このリポジトリのURLを入力すると追加できます。`/auth-init` を実行するたびに、サーバーごとの実行回数をD1に保存し、nexusのAPI proxyで取得したBotの名前を表示します。

## 開発

```bash
npm install
npm run build && npm run pack && npm run smoke
```

`smoke` は、配布するものと同じ成果物をローカルのD1で動かし、`/health` とコマンドの応答を確認します。

## テーブルを変更する

`packages/workers/migrations/DB/` に、`0002_....sql` のように新しいファイルを追加します。updaterが、新しいバージョンに切り替える前に、ファイル名の順に適用します。

- 公開したファイルは変更しない
- 前のバージョンも動作し続けるSQLだけを使う。適用したSQLは、更新に失敗しても元に戻らない

## 配布する

`packages/workers/package.json` の `version` を上げてマージすると、CIが自動でGitHub Releaseを作成します。`version` を変えていないマージでは、何も公開しません。

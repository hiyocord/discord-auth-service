# discord-auth-service

Discordサーバーの参加者を、Turnstileと接続元のIPアドレスで確認し、ロールを付与するサービスです。

## 使い方

1. CloudflareのTurnstileでウィジェットを作成する。ホスト名には、`<サブドメイン>.workers.dev` を登録する
2. nexusの管理画面の「サービスを追加」に、このリポジトリのURLと、Turnstileのサイトキー、シークレットキーを入力する
3. Botに「ロールの管理」の権限を付け、Botのロールを、付与するロールより上に移動する
4. Discordで、サーバーの管理者が `/auth-init` を実行する

| 引数 | 内容 |
| --- | --- |
| `role` | 認証に成功した参加者に付与するロール(必須) |
| `success` | 認証に成功したときのログを送るチャンネル |
| `error` | 認証に失敗したときのログを送るチャンネル |

Turnstileのキーは、nexusの管理画面でこのサービスを開き、「設定」で変更できます。

`/auth-init` をもう一度実行すると、設定を上書きします。ログのチャンネルには、Botがメッセージを送信できる権限が必要です。**ログには参加者のIPアドレスが含まれるため、管理者だけが見られるチャンネルを指定してください。**

参加者がボタンを押すと、5分間有効なURLが本人にだけ表示されます。URLを開いてTurnstileを通過すると、次のどちらにも当てはまらない場合にロールを付与します。

- 拒否する対象のAS番号かIPアドレス、またはTorからのアクセス
- 直近7日間に、同じIPアドレスで別のアカウントが認証している。IPv6は上位64bitで比較する

### 認証を拒否する対象

サーバーの管理者が、`/auth-block` でサーバーごとに管理します。

| コマンド | 内容 |
| --- | --- |
| `/auth-block add` | `target` にAS番号(`AS64496`)、IPアドレス、CIDR(`192.0.2.0/24`)を指定して追加する。空白かカンマで区切ると複数指定できる。`name` は一覧とログに表示する説明 |
| `/auth-block remove` | `target` に指定した対象を外す |
| `/auth-block list` | 一覧を表示する |

- 初めて `/auth-init` を実行したときに、VPNの出口にも使われる[主なクラウドのAS番号](packages/workers/migrations/DB/0004_add_block_list.sql)を登録する
- 自前のAS番号を持たない事業者は、IPアドレスの範囲で指定する
- 接続元のAS番号は、Cloudflareがリクエストに付ける [`request.cf.asn`](https://developers.cloudflare.com/workers/runtime-apis/request/#incomingrequestcfproperties) を使う

### 制限

- すべてのVPNを検出できるわけではない
- 家族や学校、携帯電話の回線などでIPアドレスを共有していると、別人でも拒否することがある。その場合は、管理者が手動でロールを付与する
- URLを開いた人がボタンを押した本人であることは確認しない

### 0.3.0以前から更新する

0.3.0以前は動作確認用のモックです。0.4.0ではTurnstileのキーと権限が増えるため、自動更新は保留されます。nexusの管理画面でこのサービスを開き、「設定」でキーを入力して権限に同意すると更新されます。更新した後に、Discordで `/auth-init` を実行してください。

## 開発

```bash
npm install
npm run check && npm test && npm run build && npm run pack && npm run smoke
```

`smoke` は、配布するものと同じ成果物をローカルのD1で動かし、`/health` と、設定から認証までの流れを確認します。Turnstileは[テスト用のキー](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)で検証するため、インターネットへの接続が必要です。

## テーブルを変更する

`packages/workers/migrations/DB/` に、`0002_....sql` のように新しいファイルを追加します。updaterが、新しいバージョンに切り替える前に、ファイル名の順に適用します。

- 公開したファイルは変更しない
- 前のバージョンも動作し続けるSQLだけを使う。適用したSQLは、更新に失敗しても元に戻らない

## 配布する

バージョンは[changesets](https://github.com/changesets/changesets)で管理します。

1. 利用者に配布する変更のPRに、`npx changeset` で作成したファイルを含める
2. `master` にマージすると、バージョンを上げるPR(Version Packages)が作成される
3. そのPRをマージすると、CIがGitHub Releaseを作成し、利用者に配布される

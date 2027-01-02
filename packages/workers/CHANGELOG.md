# discord-auth-service

## 0.5.0

### Minor Changes

- [#168](https://github.com/hiyocord/discord-auth-service/pull/168) [`b9686d6`](https://github.com/hiyocord/discord-auth-service/commit/b9686d68f03979cec1f69b2ea7a307f1d12ec5dc) Thanks [@kurages](https://github.com/kurages)! - 認証を拒否するIPアドレスの範囲を指定できるようにする。AS番号の一覧もデータベースに移し、どちらも `/auth-block` でサーバーごとに管理できるようにする

## 0.4.3

### Patch Changes

- [#166](https://github.com/hiyocord/discord-auth-service/pull/166) [`265b5d4`](https://github.com/hiyocord/discord-auth-service/commit/265b5d4e94c1ae8be178ef3f5e5b1c5e1c50c494) Thanks [@kurages](https://github.com/kurages)! - 依存関係を更新し、`cf` に移行する。動作は変わらない。

## 0.4.2

### Patch Changes

- [#160](https://github.com/hiyocord/discord-auth-service/pull/160) [`da04981`](https://github.com/hiyocord/discord-auth-service/commit/da04981dbaca7809f5f7adbf7b404814e21da676) Thanks [@kurages](https://github.com/kurages)! - 同じIPの別アカウント検出を、サーバー(guild)ごとにスコープするようにした。別サーバーで認証したアカウントのIDが、このサーバーのエラーチャンネルに露出しないようにし、別人が同じ回線を使う他サーバーでの誤検知も避ける。

- [#163](https://github.com/hiyocord/discord-auth-service/pull/163) [`7b8d5ae`](https://github.com/hiyocord/discord-auth-service/commit/7b8d5ae6d7f98b6bd80cf698bda68643798a7f2f) Thanks [@kurages](https://github.com/kurages)! - 配布物の作成と配布前の動作確認を、`@hiyocord/hiyocord-nexus-cli` の `hiyocord pack` と `hiyocord smoke` に置き換えた。サービスの動作は変わらない。

## 0.4.1

### Patch Changes

- [#158](https://github.com/hiyocord/discord-auth-service/pull/158) [`c90aded`](https://github.com/hiyocord/discord-auth-service/commit/c90aded1588ac063ce979bd9bff5901ac23dc610) Thanks [@kurages](https://github.com/kurages)! - Turnstileの確認が完了したら自動で認証し、完了する前にボタンを押してエラーになることを防ぐ

## 0.4.0

### Minor Changes

- [#156](https://github.com/hiyocord/discord-auth-service/pull/156) [`02d57d4`](https://github.com/hiyocord/discord-auth-service/commit/02d57d49b2571fc2c2106a101269c6dd2ed7709c) Thanks [@kurages](https://github.com/kurages)! - 参加者をTurnstileとIPアドレスで確認し、ロールを付与する機能を追加する。更新するには、nexusの管理画面でTurnstileのキーの入力と、権限への同意が必要

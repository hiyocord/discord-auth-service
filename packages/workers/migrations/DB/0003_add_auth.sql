ALTER TABLE auth_setting ADD COLUMN role_id TEXT;
ALTER TABLE auth_setting ADD COLUMN success_channel_id TEXT;
ALTER TABLE auth_setting ADD COLUMN error_channel_id TEXT;

-- 発行したURL。参加者ごとに最新の1件だけを有効にする
CREATE TABLE auth_request (
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  PRIMARY KEY (guild_id, user_id)
);
CREATE INDEX auth_request_expires_at ON auth_request (expires_at);

-- 同じIPアドレスを使う別のアカウントを検出するための履歴
CREATE TABLE auth_history (
  id INTEGER PRIMARY KEY,
  ip TEXT NOT NULL,
  guild_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  authenticated_at INTEGER NOT NULL
);
CREATE INDEX auth_history_ip ON auth_history (ip);
CREATE INDEX auth_history_authenticated_at ON auth_history (authenticated_at);

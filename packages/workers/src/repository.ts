import type { Env } from "./env";

type Database = Env["DB"];

const MINUTE = 60 * 1000;
export const REQUEST_TTL_MINUTES = 5;
const HISTORY_TTL = 7 * 24 * 60 * MINUTE;

export interface AuthSetting {
  guild_id: string;
  role_id: string;
  success_channel_id: string | null;
  error_channel_id: string | null;
}

export interface AuthRequest {
  guild_id: string;
  user_id: string;
  username: string;
}

export const saveSetting = (db: Database, it: AuthSetting) =>
  db.batch([
    // 管理者が外した対象を戻さないように、初めて設定するときだけ複製する
    db
      .prepare(
        `INSERT INTO blocked_asn (guild_id, asn, name) SELECT ?1, asn, name FROM default_blocked_asn
         WHERE NOT EXISTS (SELECT 1 FROM auth_setting WHERE guild_id = ?1)`,
      )
      .bind(it.guild_id),
    db
      .prepare(
        `INSERT INTO auth_setting (guild_id, role_id, success_channel_id, error_channel_id) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (guild_id) DO UPDATE SET
           role_id = excluded.role_id,
           success_channel_id = excluded.success_channel_id,
           error_channel_id = excluded.error_channel_id`,
      )
      .bind(it.guild_id, it.role_id, it.success_channel_id, it.error_channel_id),
  ]);

// モックのバージョンで作成された行には、role_idがない
export const findSetting = (db: Database, guildId: string) =>
  db
    .prepare(
      `SELECT guild_id, role_id, success_channel_id, error_channel_id FROM auth_setting
       WHERE guild_id = ?1 AND role_id IS NOT NULL`,
    )
    .bind(guildId)
    .first<AuthSetting>();

/** @returns URLに含めるトークン。同じ参加者に発行済みのものは無効になる */
export async function createRequest(db: Database, it: AuthRequest) {
  const token = crypto.randomUUID();
  const now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM auth_request WHERE expires_at <= ?1").bind(now),
    db
      .prepare(
        `INSERT INTO auth_request (guild_id, user_id, username, token, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT (guild_id, user_id) DO UPDATE SET
           username = excluded.username, token = excluded.token, expires_at = excluded.expires_at`,
      )
      .bind(it.guild_id, it.user_id, it.username, token, now + REQUEST_TTL_MINUTES * MINUTE),
  ]);
  return token;
}

export const isValidRequest = async (db: Database, token: string) =>
  (await db
    .prepare("SELECT 1 FROM auth_request WHERE token = ?1 AND expires_at > ?2")
    .bind(token, Date.now())
    .first()) !== null;

/** トークンを使用済みにする。無効なトークンであればnullを返す */
export const consumeRequest = (db: Database, token: string) =>
  db
    .prepare("DELETE FROM auth_request WHERE token = ?1 AND expires_at > ?2 RETURNING guild_id, user_id, username")
    .bind(token, Date.now())
    .first<AuthRequest>();

/**
 * 直近に同じ回線から、同じサーバーで別のアカウントが認証していなければ、履歴に追加する
 * 重複判定と返却IDはguild_idでスコープする。別サーバーのアカウントIDを、このサーバーの
 * ログ(エラーチャンネル)に露出させないため、また別人が同じ回線を使う他サーバーでの
 * 誤検知を避けるため。
 * @returns 同じサーバーで認証していた別のアカウントのID
 */
export async function recordUnlessDuplicated(db: Database, network: string, { guild_id, user_id }: AuthRequest) {
  const now = Date.now();
  // batchは1つのトランザクションで実行されるため、同時に認証されても重複を見逃さない
  const results = await db.batch<{ user_id: string }>([
    db.prepare("DELETE FROM auth_history WHERE authenticated_at <= ?1").bind(now - HISTORY_TTL),
    db
      .prepare(
        `INSERT INTO auth_history (ip, guild_id, user_id, authenticated_at) SELECT ?1, ?2, ?3, ?4
         WHERE NOT EXISTS (SELECT 1 FROM auth_history WHERE ip = ?1 AND guild_id = ?2 AND user_id <> ?3)`,
      )
      .bind(network, guild_id, user_id, now),
    db
      .prepare("SELECT user_id FROM auth_history WHERE ip = ?1 AND guild_id = ?2 AND user_id <> ?3 LIMIT 1")
      .bind(network, guild_id, user_id),
  ]);
  return results[2]?.results[0]?.user_id;
}

/** 必要なテーブルが揃っているか */
export const isDatabaseReady = (db: Database) =>
  db
    .batch([
      db.prepare("SELECT role_id FROM auth_setting LIMIT 1"),
      db.prepare("SELECT token FROM auth_request LIMIT 1"),
      db.prepare("SELECT ip FROM auth_history LIMIT 1"),
      db.prepare("SELECT asn FROM blocked_asn LIMIT 1"),
      db.prepare("SELECT cidr FROM blocked_ipv4 LIMIT 1"),
      db.prepare("SELECT cidr FROM blocked_ipv6 LIMIT 1"),
    ])
    .then(
      () => true,
      () => false,
    );

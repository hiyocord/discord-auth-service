import type { Env } from "./env";
import type { AddressValue, BlockTarget } from "./ip";

type Database = Env["DB"];

export interface Block {
  /** AS番号かCIDR */
  target: string;
  name: string;
}

const split = (targets: BlockTarget[]) => {
  const networks = targets.filter((it) => it.type === "network");
  return {
    asns: targets.filter((it) => it.type === "asn").map((it) => it.asn),
    networks,
    ofVersion: (version: AddressValue["version"]) => networks.filter((it) => it.from.version === version),
  };
};

/** 接続元のAS番号かIPアドレスが、拒否の対象であれば返す */
export const findBlock = (db: Database, guildId: string, asn: number | undefined, address: AddressValue) => {
  const byAsn = "SELECT 'AS' || asn AS target, name FROM blocked_asn WHERE guild_id = ?1 AND asn = ?2";
  return address.version === 4
    ? db
        .prepare(
          `${byAsn} UNION ALL
           SELECT cidr, name FROM blocked_ipv4 WHERE guild_id = ?1 AND from_addr <= ?3 AND to_addr >= ?3
           LIMIT 1`,
        )
        .bind(guildId, asn ?? null, address.value)
        .first<Block>()
    : db
        .prepare(
          `${byAsn} UNION ALL
           SELECT cidr, name FROM blocked_ipv6
           WHERE guild_id = ?1
             AND (from_addr_high, from_addr_low) <= (CAST(?3 AS INTEGER), CAST(?4 AS INTEGER))
             AND (to_addr_high, to_addr_low) >= (CAST(?3 AS INTEGER), CAST(?4 AS INTEGER))
           LIMIT 1`,
        )
        .bind(guildId, asn ?? null, address.high, address.low)
        .first<Block>();
};

/** 登録済みの対象は、名前を更新する */
export async function addBlocks(db: Database, guildId: string, targets: BlockTarget[], name: string) {
  const { asns, ofVersion } = split(targets);
  // 対象の数だけクエリを実行しないように、JSONにまとめて渡す
  const insert = (sql: string, values: unknown[]) => db.prepare(sql).bind(guildId, name, JSON.stringify(values));
  await db.batch([
    insert(
      `INSERT INTO blocked_asn (guild_id, asn, name)
       SELECT ?1, value, ?2 FROM json_each(?3) WHERE true
       ON CONFLICT DO UPDATE SET name = excluded.name`,
      asns,
    ),
    insert(
      `INSERT INTO blocked_ipv4 (guild_id, from_addr, to_addr, cidr, name)
       SELECT ?1, value ->> '$.from.value', value ->> '$.to.value', value ->> '$.cidr', ?2 FROM json_each(?3) WHERE true
       ON CONFLICT DO UPDATE SET name = excluded.name`,
      ofVersion(4),
    ),
    insert(
      `INSERT INTO blocked_ipv6 (guild_id, from_addr_high, from_addr_low, to_addr_high, to_addr_low, cidr, name)
       SELECT ?1, value ->> '$.from.high', value ->> '$.from.low', value ->> '$.to.high', value ->> '$.to.low', value ->> '$.cidr', ?2
       FROM json_each(?3) WHERE true
       ON CONFLICT DO UPDATE SET name = excluded.name`,
      ofVersion(6),
    ),
  ]);
}

/** @returns 削除した件数 */
export async function removeBlocks(db: Database, guildId: string, targets: BlockTarget[]) {
  const { asns, networks } = split(targets);
  const remove = (table: string, column: string, values: unknown[]) =>
    db
      .prepare(`DELETE FROM ${table} WHERE guild_id = ?1 AND ${column} IN (SELECT value FROM json_each(?2)) RETURNING 1`)
      .bind(guildId, JSON.stringify(values));
  const cidrs = networks.map((it) => it.cidr);
  const results = await db.batch([
    remove("blocked_asn", "asn", asns),
    remove("blocked_ipv4", "cidr", cidrs),
    remove("blocked_ipv6", "cidr", cidrs),
  ]);
  return results.reduce((count, it) => count + it.results.length, 0);
}

export async function listBlocks(db: Database, guildId: string, limit: number, offset: number) {
  const all = `
    SELECT 0 AS kind, asn AS a, 0 AS b, 'AS' || asn AS target, name FROM blocked_asn WHERE guild_id = ?1
    UNION ALL SELECT 4, from_addr, to_addr, cidr, name FROM blocked_ipv4 WHERE guild_id = ?1
    UNION ALL SELECT 6, from_addr_high, from_addr_low, cidr, name FROM blocked_ipv6 WHERE guild_id = ?1`;
  const [blocks, count] = await db.batch([
    db.prepare(`SELECT target, name FROM (${all}) ORDER BY kind, a, b, target LIMIT ?2 OFFSET ?3`).bind(guildId, limit, offset),
    db.prepare(`SELECT COUNT(*) AS total FROM (${all})`).bind(guildId),
  ]);
  return { blocks: (blocks?.results ?? []) as Block[], total: (count?.results[0] as { total: number }).total };
}

-- サーバーごとの、認証を拒否するAS番号
CREATE TABLE blocked_asn (
  guild_id TEXT NOT NULL,
  asn INTEGER NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (guild_id, asn)
) WITHOUT ROWID;

-- サーバーごとの、認証を拒否するIPアドレスの範囲。検索を速くするため、数値に変換した範囲の両端を保存する
CREATE TABLE blocked_ipv4 (
  guild_id TEXT NOT NULL,
  from_addr INTEGER NOT NULL,
  to_addr INTEGER NOT NULL,
  cidr TEXT NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (guild_id, from_addr, to_addr)
) WITHOUT ROWID;

-- 128bitを、上位と下位の64bitに分ける。符号付きの整数で大小を比較できるように、それぞれ2^63を引いて保存する
CREATE TABLE blocked_ipv6 (
  guild_id TEXT NOT NULL,
  from_addr_high INTEGER NOT NULL,
  from_addr_low INTEGER NOT NULL,
  to_addr_high INTEGER NOT NULL,
  to_addr_low INTEGER NOT NULL,
  cidr TEXT NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (guild_id, from_addr_high, from_addr_low, to_addr_high, to_addr_low)
) WITHOUT ROWID;

-- サーバーを初めて設定したときに、blocked_asnへ複製する
CREATE TABLE default_blocked_asn (
  asn INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);
INSERT INTO default_blocked_asn (asn, name) VALUES
  (14618, 'Amazon'),
  (16509, 'Amazon'),
  (396982, 'Google Cloud'),
  (8075, 'Microsoft'),
  (31898, 'Oracle Cloud'),
  (14061, 'DigitalOcean'),
  (16276, 'OVH'),
  (20473, 'Vultr'),
  (24940, 'Hetzner'),
  (63949, 'Linode'),
  (9009, 'M247'),
  (60068, 'Datacamp'),
  (212238, 'Datacamp');
INSERT INTO blocked_asn (guild_id, asn, name)
  SELECT auth_setting.guild_id, default_blocked_asn.asn, default_blocked_asn.name FROM auth_setting, default_blocked_asn;

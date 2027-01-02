import assert from "node:assert/strict";
import { test } from "node:test";
import { isTor, parseAddress, parseTarget, toNetwork } from "./ip.ts";

test("IPv4は全体を、IPv6は上位64bitを比較する", () => {
  assert.equal(toNetwork("192.0.2.1"), "192.0.2.1");
  assert.equal(toNetwork("2001:db8:1:2:3:4:5:6"), "2001:db8:1:2::/64");
  assert.equal(toNetwork("2001:0DB8:0001:0002::1"), "2001:db8:1:2::/64");
  assert.equal(toNetwork("2001:db8::1"), "2001:db8:0:0::/64");
  assert.equal(toNetwork("2001:db8:1:2:3:4:5::"), "2001:db8:1:2::/64");
});

test("Torからのアクセスを検出する", () => {
  assert.equal(isTor("T1"), true);
  assert.equal(isTor("JP"), false);
  assert.equal(isTor(undefined), false);
});

test("AS番号を読み取る", () => {
  assert.deepEqual(parseTarget("AS64496"), { type: "asn", asn: 64496 });
  assert.deepEqual(parseTarget("as4294967295"), { type: "asn", asn: 4294967295 });
  assert.deepEqual(parseTarget("64496"), { type: "asn", asn: 64496 });
  for (const it of ["AS0", "AS4294967296", "AS", "AS-1"]) assert.equal(parseTarget(it), undefined, it);
});

test("CIDRを範囲に変換する", () => {
  const range = (text: string) => {
    const target = parseTarget(text);
    assert.ok(target?.type === "network", text);
    return target;
  };
  // 符号付き32bitでは負になるアドレスも、大小の順が変わらない
  assert.deepEqual(range("192.0.2.130/25"), {
    type: "network", cidr: "192.0.2.128/25", from: { version: 4, value: 3221226112 }, to: { version: 4, value: 3221226239 },
  });
  assert.deepEqual(range("0.0.0.0/0").to, { version: 4, value: 4294967295 });
  // 長さを省略すると、1つのアドレスだけを対象にする
  assert.equal(range("192.0.2.1").cidr, "192.0.2.1/32");
  const single = range("2001:0DB8::1");
  assert.equal(single.cidr, "2001:db8::1/128");
  assert.deepEqual(single.from, single.to);
  assert.deepEqual(parseAddress("2001:db8::1"), single.from);

  const { cidr, from, to } = range("2001:db8:1::5/48");
  assert.equal(cidr, "2001:db8:1::/48");
  assert.deepEqual(from, { version: 6, high: (0x20010db800010000n - 2n ** 63n).toString(), low: (-(2n ** 63n)).toString() });
  assert.deepEqual(to, { version: 6, high: (0x20010db80001ffffn - 2n ** 63n).toString(), low: (2n ** 63n - 1n).toString() });
});

test("読み取れない対象を拒否する", () => {
  for (const it of ["", "example.com", "192.0.2.0/33", "192.0.2", "192.0.2.0/", "2001:db8::/129", "2001:db8::1::2", "192.0.2.0/24/1"]) {
    assert.equal(parseTarget(it), undefined, it);
  }
});

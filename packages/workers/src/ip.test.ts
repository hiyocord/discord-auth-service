import assert from "node:assert/strict";
import { test } from "node:test";
import { isAnonymized, toNetwork } from "./ip.ts";

test("IPv4は全体を、IPv6は上位64bitを比較する", () => {
  assert.equal(toNetwork("192.0.2.1"), "192.0.2.1");
  assert.equal(toNetwork("2001:db8:1:2:3:4:5:6"), "2001:db8:1:2::/64");
  assert.equal(toNetwork("2001:0DB8:0001:0002::1"), "2001:db8:1:2::/64");
  assert.equal(toNetwork("2001:db8::1"), "2001:db8:0:0::/64");
  assert.equal(toNetwork("2001:db8:1:2:3:4:5::"), "2001:db8:1:2::/64");
});

test("クラウドとTorからのアクセスを検出する", () => {
  assert.equal(isAnonymized({ asn: 16509, country: "JP" }), true);
  assert.equal(isAnonymized({ asn: 64496, country: "T1" }), true);
  assert.equal(isAnonymized({ asn: 64496, country: "JP" }), false);
  assert.equal(isAnonymized(undefined), false);
});

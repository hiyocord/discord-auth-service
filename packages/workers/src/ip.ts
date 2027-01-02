import { Cidr, IpAddress } from "cidr-calc";

// https://developers.cloudflare.com/network/ip-geolocation/
const TOR = "T1";
export const isTor = (country?: string | null) => country === TOR;

const MAX_ASN = 2 ** 32 - 1;
const OFFSET = 1n << 63n;

/** D1で大小を比較するための値。IPv6は、JavaScriptのnumberで正確に表せないため文字列にする */
export type AddressValue = { version: 4; value: number } | { version: 6; high: string; low: string };

export type BlockTarget = { type: "asn"; asn: number } | { type: "network"; cidr: string; from: AddressValue; to: AddressValue };

function toValue(address: IpAddress): AddressValue {
  const view = new DataView(new Uint8Array(address.toByteArray()).buffer);
  if (view.byteLength === 4) return { version: 4, value: view.getUint32(0) };
  const read = (offset: number) => (view.getBigUint64(offset) - OFFSET).toString();
  return { version: 6, high: read(0), low: read(8) };
}

export const parseAddress = (ip: string) => toValue(IpAddress.of(ip));

/**
 * 「AS64496」「64496」「192.0.2.0/24」「2001:db8::1」などの形式を読み取る
 * @returns 読み取れない場合はundefined
 */
export function parseTarget(text: string): BlockTarget | undefined {
  const asn = /^(?:AS)?(\d+)$/i.exec(text)?.[1];
  if (asn) {
    const value = Number(asn);
    return value > 0 && value <= MAX_ASN ? { type: "asn", asn: value } : undefined;
  }
  const [, ip = "", length] = /^([^/]+)(?:\/(\d{1,3}))?$/.exec(text) ?? [];
  try {
    const address = IpAddress.of(ip);
    const bits = address.toByteArray().length * 8;
    const prefix = length === undefined ? bits : Number(length);
    if (prefix > bits) return undefined;
    const { startIpAddr, endIpAddr } = new Cidr(address, prefix).toIpRange();
    return { type: "network", cidr: `${startIpAddr}/${prefix}`, from: toValue(startIpAddr), to: toValue(endIpAddr) };
  } catch {
    return undefined;
  }
}

/**
 * 同じ回線か比較するための値。
 * IPv6の下位64bitは端末が自由に変更できるため、上位64bitだけを使う
 */
export function toNetwork(ip: string) {
  if (!ip.includes(":")) return ip;
  const [head = [], tail = []] = ip.split("::").map((it) => it.split(":").filter(Boolean));
  const groups = [...head, ...Array<string>(8 - head.length - tail.length).fill("0"), ...tail];
  return `${groups.slice(0, 4).map((it) => parseInt(it, 16).toString(16)).join(":")}::/64`;
}

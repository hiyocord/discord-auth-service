/** VPNの出口にも使われる、主なクラウドやホスティング事業者のAS番号 */
const HOSTING_ASNS = new Set([
  14618, 16509, // Amazon
  396982, // Google Cloud
  8075, // Microsoft
  31898, // Oracle Cloud
  14061, // DigitalOcean
  16276, // OVH
  20473, // Vultr
  24940, // Hetzner
  63949, // Linode
  9009, // M247
  60068, 212238, // Datacamp
]);

// https://developers.cloudflare.com/network/ip-geolocation/
const TOR = "T1";

/** VPNやクラウドサービスなど、接続元を隠せる経路からのアクセスか */
export const isAnonymized = ({ asn, country }: { asn?: number; country?: string | null } = {}) =>
  country === TOR || (asn !== undefined && HOSTING_ASNS.has(asn));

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

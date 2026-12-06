import "server-only";

import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Outbound fetch for URLs typed by a user (organizer import sources). It refuses anything that
 * is not a public http(s) address, before the request and again on every redirect hop, so a
 * submitted link cannot make the server read its own network (loopback, private ranges, cloud
 * metadata). Bodies are read with a hard size cap.
 *
 * Known limit: the host is resolved here and again by `fetch`, so a DNS answer that changes
 * between the two is not caught. The address check still blocks every direct attempt.
 */

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

const ALLOWED_PORTS = new Set(["", "80", "443", "8080", "8443"]);
const MAX_REDIRECTS = 4;

const ipv4ToNumber = (address: string) => address.split(".").reduce((total, part) => total * 256 + Number(part), 0);

const BLOCKED_IPV4_RANGES: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

export function isPublicIpAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) {
    const value = ipv4ToNumber(address);
    return !BLOCKED_IPV4_RANGES.some(([base, bits]) => {
      const size = 2 ** (32 - bits);
      const start = Math.floor(ipv4ToNumber(base) / size) * size;
      return value >= start && value < start + size;
    });
  }
  if (version === 6) {
    const normalized = address.toLowerCase();
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(normalized);
    if (mapped) return isPublicIpAddress(mapped[1]);
    if (normalized === "::" || normalized === "::1") return false;
    // Unique local (fc00::/7), link-local (fe80::/10), multicast (ff00::/8), IPv4-mapped hex, NAT64, documentation.
    return !/^(f[cd]|fe[89ab]|ff|::ffff:|64:ff9b:|2001:db8:)/.test(normalized);
  }
  return false;
}

export async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new UnsafeUrlError("Adresse invalide.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new UnsafeUrlError("Seules les adresses http(s) sont acceptées.");
  if (url.username || url.password) throw new UnsafeUrlError("Les adresses avec identifiants ne sont pas acceptées.");
  if (!ALLOWED_PORTS.has(url.port)) throw new UnsafeUrlError("Ce port n'est pas autorisé.");
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  if (!hostname || hostname === "localhost" || /\.(local|localhost|internal|lan|home|corp)$/i.test(hostname)) {
    throw new UnsafeUrlError("Cette adresse n'est pas publique.");
  }
  if (isIP(hostname)) {
    if (!isPublicIpAddress(hostname)) throw new UnsafeUrlError("Cette adresse n'est pas publique.");
    return url;
  }
  let addresses: Array<{ address: string }>;
  try {
    addresses = await lookup(hostname, { all: true });
  } catch {
    throw new UnsafeUrlError("Ce site est introuvable.");
  }
  if (addresses.length === 0 || addresses.some((entry) => !isPublicIpAddress(entry.address))) {
    throw new UnsafeUrlError("Cette adresse n'est pas publique.");
  }
  return url;
}

/** `fetch` restricted to public http(s) addresses, with every redirect hop re-checked. */
export async function safeFetch(rawUrl: string, init: RequestInit = {}): Promise<Response> {
  let current = (await assertPublicHttpUrl(rawUrl)).toString();
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await fetch(current, { ...init, redirect: "manual" });
    if (response.status < 300 || response.status >= 400 || response.status === 304) return response;
    const location = response.headers.get("location");
    await response.body?.cancel().catch(() => undefined);
    if (!location) return response;
    current = (await assertPublicHttpUrl(new URL(location, current).toString())).toString();
  }
  throw new UnsafeUrlError("Trop de redirections.");
}

/** Reads at most `maxBytes` of a response body; `truncated` tells whether the source was longer. */
export async function readBodyCapped(response: Response, maxBytes: number): Promise<{ bytes: Uint8Array; truncated: boolean }> {
  const reader = response.body?.getReader();
  if (!reader) return { bytes: new Uint8Array(), truncated: false };
  const chunks: Uint8Array[] = [];
  let total = 0;
  let truncated = false;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (total + value.byteLength > maxBytes) {
      chunks.push(value.subarray(0, maxBytes - total));
      total = maxBytes;
      truncated = true;
      await reader.cancel().catch(() => undefined);
      break;
    }
    chunks.push(value);
    total += value.byteLength;
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { bytes, truncated };
}

import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { Readable } from "node:stream";
import zlib from "node:zlib";

/** Thrown when a URL is rejected before or during a fetch because it could reach internal systems. */
export class UnsafeUrlError extends Error {}
export class FetchFailedError extends Error {}

const blocked = new net.BlockList();
// IPv4: loopback, private, link-local (includes the cloud metadata server 169.254.169.254), CGNAT, test and reserved ranges.
for (const [range, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(range, prefix, "ipv4");
}
// IPv6: anything outside 2000::/3 is rejected by the first-hextet check below (this also covers
// IPv4-mapped ::ffff:a.b.c.d, which must not be listed here because it would block all IPv4).
// These are the special ranges inside 2000::/3 plus transition ranges that embed IPv4 addresses.
for (const [range, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["64:ff9b::", 96],
  ["100::", 64],
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
] as const) {
  blocked.addSubnet(range, prefix, "ipv6");
}

/** True only for addresses on the public internet. */
export function isPublicAddress(address: string): boolean {
  const family = net.isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  if (family === 6) {
    const firstHextet = Number.parseInt(address.split(":")[0] || "0", 16);
    if (!(firstHextet >= 0x2000 && firstHextet <= 0x3fff)) return false;
    return !blocked.check(address, "ipv6");
  }
  return false;
}

/** Validates the scheme, credentials, port and host of a URL a user supplied. */
export function parsePublicUrl(raw: string, { allowPrivate = false }: { allowPrivate?: boolean } = {}): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeUrlError("Invalid URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new UnsafeUrlError("Only http and https are allowed");
  if (url.username || url.password) throw new UnsafeUrlError("Credentials in URLs are not allowed");
  if (allowPrivate) return url;

  const defaultPort = url.protocol === "https:" ? "443" : "80";
  if (url.port && url.port !== defaultPort) throw new UnsafeUrlError("Only standard ports are allowed");

  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host) throw new UnsafeUrlError("Missing host");
  // IP literals skip DNS, so they must be checked here. WHATWG parsing already normalises 0x7f.1 and 2130706433.
  if (net.isIP(host) && !isPublicAddress(host)) throw new UnsafeUrlError("Address is not public");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    throw new UnsafeUrlError("Host is not public");
  }
  return url;
}

type LookupCallback = (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void;

/** Resolves the host at connect time and refuses non-public results, which also defeats DNS rebinding. */
export function guardedLookup(hostname: string, options: dns.LookupOptions, callback: LookupCallback) {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, []);
    const list = addresses as dns.LookupAddress[];
    if (list.length === 0 || list.some((entry) => !isPublicAddress(entry.address))) {
      return callback(new UnsafeUrlError("Host resolves to a non-public address") as NodeJS.ErrnoException, []);
    }
    if (options.all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  /** Tests only: permit loopback so a local server can be used. */
  allowPrivate?: boolean;
  userAgent?: string;
}

export interface SafeFetchResult {
  url: string;
  status: number;
  contentType: string;
  text: string;
}

const DEFAULTS = {
  timeoutMs: 8000,
  maxBytes: 1_500_000,
  maxRedirects: 3,
  userAgent: "GiveItToMePlzBot/1.0 (wishlist link preview, user-initiated)",
};

type ResolvedOptions = typeof DEFAULTS & { allowPrivate: boolean };

function decodeBody(body: Buffer, contentType: string): string {
  const charset = /charset=([\w-]+)/i.exec(contentType)?.[1] ?? "utf-8";
  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}

function requestOnce(url: URL, options: ResolvedOptions) {
  return new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const request = client.request(
      url,
      {
        method: "GET",
        timeout: options.timeoutMs,
        lookup: options.allowPrivate ? undefined : (guardedLookup as unknown as net.LookupFunction),
        headers: {
          "user-agent": options.userAgent,
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-encoding": "gzip, deflate, br",
          "accept-language": "da,en;q=0.8",
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          response.resume();
          return resolve({ status, headers: response.headers, body: Buffer.alloc(0) });
        }

        let stream: Readable = response;
        const encoding = String(response.headers["content-encoding"] ?? "").toLowerCase();
        if (encoding === "gzip") stream = response.pipe(zlib.createGunzip());
        else if (encoding === "deflate") stream = response.pipe(zlib.createInflate());
        else if (encoding === "br") stream = response.pipe(zlib.createBrotliDecompress());

        const chunks: Buffer[] = [];
        let size = 0;
        let finished = false;
        stream.on("data", (chunk: Buffer) => {
          if (finished) return;
          size += chunk.length;
          if (size > options.maxBytes) {
            // The metadata we want is near the top of a page, so stop downloading the rest.
            finished = true;
            chunks.push(chunk.subarray(0, chunk.length - (size - options.maxBytes)));
            request.destroy();
            resolve({ status, headers: response.headers, body: Buffer.concat(chunks) });
            return;
          }
          chunks.push(chunk);
        });
        stream.on("end", () => {
          if (!finished) resolve({ status, headers: response.headers, body: Buffer.concat(chunks) });
        });
        stream.on("error", (error) => {
          if (!finished) reject(new FetchFailedError(error.message));
        });
      },
    );
    request.on("timeout", () => request.destroy(new FetchFailedError("Request timed out")));
    request.on("error", (error) => reject(error instanceof UnsafeUrlError ? error : new FetchFailedError(error.message)));
    request.end();
  });
}

/**
 * Reads where a link shortener or redirect service points, one step at a time, without opening the page it leads to.
 * Only hosts accepted by `isRedirector` are contacted. Returns null when it does not end at another public address.
 */
export async function resolveRedirect(
  rawUrl: string,
  isRedirector: (url: string) => boolean,
  overrides: SafeFetchOptions = {},
): Promise<string | null> {
  const options: ResolvedOptions = { ...DEFAULTS, allowPrivate: false, ...overrides };
  let url = parsePublicUrl(rawUrl, { allowPrivate: options.allowPrivate });
  for (let hop = 0; hop <= options.maxRedirects; hop++) {
    if (!isRedirector(url.toString())) return url.toString();
    const { status, headers } = await requestOnce(url, options);
    if (status < 300 || status >= 400 || !headers.location) return null;
    url = parsePublicUrl(new URL(String(headers.location), url).toString(), { allowPrivate: options.allowPrivate });
  }
  return null;
}

/** Fetches an HTML page a user pointed us at, without letting them reach internal systems. */
export async function safeFetchText(rawUrl: string, overrides: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const options: ResolvedOptions = { ...DEFAULTS, allowPrivate: false, ...overrides };
  let url = parsePublicUrl(rawUrl, { allowPrivate: options.allowPrivate });

  for (let hop = 0; hop <= options.maxRedirects; hop++) {
    const { status, headers, body } = await requestOnce(url, options);

    if (status >= 300 && status < 400 && headers.location) {
      // Every redirect target is validated again before we connect.
      url = parsePublicUrl(new URL(String(headers.location), url).toString(), { allowPrivate: options.allowPrivate });
      continue;
    }

    const contentType = String(headers["content-type"] ?? "");
    if (status < 200 || status >= 300) throw new FetchFailedError(`Page answered with status ${status}`);
    if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) throw new FetchFailedError("The link is not a web page");
    return { url: url.toString(), status, contentType, text: decodeBody(body, contentType) };
  }
  throw new FetchFailedError("Too many redirects");
}

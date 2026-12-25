import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FetchFailedError, guardedLookup, isPublicAddress, parsePublicUrl, resolveRedirect, safeFetchText, UnsafeUrlError } from "./safe-fetch";

describe("isPublicAddress", () => {
  it.each([
    "8.8.8.8",
    "1.1.1.1",
    "93.184.216.34",
    "2606:4700:4700::1111",
    "2a00:1450:4001:81b::200e",
  ])("accepts public address %s", (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    "127.0.0.1",
    "127.1.2.3",
    "10.0.0.5",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254", // cloud metadata server
    "169.254.0.1",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fe80::1",
    "fc00::1",
    "fd12:3456::1",
    "ff02::1",
    "::ffff:127.0.0.1",
    "::ffff:169.254.169.254",
    "64:ff9b::7f00:1",
    "2001:db8::1",
    "not-an-ip",
    "",
  ])("rejects non-public address %j", (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });
});

describe("parsePublicUrl", () => {
  it("accepts ordinary shop links", () => {
    expect(parsePublicUrl("https://www.elgiganten.dk/product/123?x=1").hostname).toBe("www.elgiganten.dk");
    expect(parsePublicUrl("http://example.com/").protocol).toBe("http:");
    expect(parsePublicUrl("https://example.com:443/").port).toBe("");
  });

  it.each([
    "ftp://example.com/",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "gopher://example.com",
    "https://user:pass@example.com/",
    "https://example.com:8080/",
    "http://localhost/",
    "http://LOCALHOST:3000/",
    "http://foo.localhost/",
    "http://metadata.google.internal/computeMetadata/v1/",
    "http://printer.local/",
    "http://127.0.0.1/",
    "http://127.1/",
    "http://0x7f.0.0.1/",
    "http://2130706433/",
    "http://169.254.169.254/latest/meta-data/",
    "http://10.1.2.3/",
    "http://192.168.0.10/",
    "http://[::1]/",
    "http://[::ffff:127.0.0.1]/",
    "http://[fe80::1]/",
    "not a url",
    "",
  ])("rejects %j", (raw) => {
    expect(() => parsePublicUrl(raw)).toThrow(UnsafeUrlError);
  });
});

describe("guardedLookup", () => {
  it("refuses hostnames that resolve to private addresses", async () => {
    const result = await new Promise<{ error: Error | null }>((resolve) => {
      guardedLookup("localhost", { all: true }, (error) => resolve({ error }));
    });
    expect(result.error).toBeInstanceOf(UnsafeUrlError);
  });
});

describe("safeFetchText", () => {
  let server: http.Server;
  let base = "";

  beforeAll(async () => {
    server = http.createServer((request, response) => {
      if (request.url === "/page") {
        response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        response.end("<html><title>Hej æøå</title></html>");
      } else if (request.url === "/redirect") {
        response.writeHead(302, { location: "/page" });
        response.end();
      } else if (request.url === "/loop") {
        response.writeHead(302, { location: "/loop" });
        response.end();
      } else if (request.url === "/json") {
        response.writeHead(200, { "content-type": "application/json" });
        response.end("{}");
      } else if (request.url === "/big") {
        response.writeHead(200, { "content-type": "text/html" });
        response.end("x".repeat(500_000));
      } else if (request.url === "/slow") {
        // never answers
      } else {
        response.writeHead(404, { "content-type": "text/html" });
        response.end("nope");
      }
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const local = { allowPrivate: true };

  it("fetches and decodes a page, following redirects", async () => {
    const direct = await safeFetchText(`${base}/page`, local);
    expect(direct.text).toContain("Hej æøå");
    const redirected = await safeFetchText(`${base}/redirect`, local);
    expect(redirected.url).toBe(`${base}/page`);
  });

  it("never connects to private addresses unless explicitly allowed", async () => {
    await expect(safeFetchText(`${base}/page`)).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  it("rejects non-HTML, error statuses, redirect loops and slow servers", async () => {
    await expect(safeFetchText(`${base}/json`, local)).rejects.toBeInstanceOf(FetchFailedError);
    await expect(safeFetchText(`${base}/missing`, local)).rejects.toBeInstanceOf(FetchFailedError);
    await expect(safeFetchText(`${base}/loop`, local)).rejects.toThrow(/redirects/);
    await expect(safeFetchText(`${base}/slow`, { ...local, timeoutMs: 300 })).rejects.toBeInstanceOf(FetchFailedError);
  });

  it("reads where a redirect points without opening the target", async () => {
    const isRedirector = (url: string) => url.endsWith("/redirect") || url.endsWith("/loop");
    expect(await resolveRedirect(`${base}/redirect`, isRedirector, local)).toBe(`${base}/page`);
    expect(await resolveRedirect(`${base}/page`, isRedirector, local)).toBe(`${base}/page`);
    expect(await resolveRedirect(`${base}/loop`, isRedirector, local)).toBeNull();
    expect(await resolveRedirect(`${base}/missing`, () => true, local)).toBeNull();
    await expect(resolveRedirect(`${base}/redirect`, isRedirector)).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  it("stops reading after the size limit", async () => {
    const result = await safeFetchText(`${base}/big`, { ...local, maxBytes: 1000 });
    expect(result.text.length).toBe(1000);
  });
});

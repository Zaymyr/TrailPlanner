import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dns = vi.hoisted(() => ({ lookup: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("node:dns/promises", () => ({ lookup: dns.lookup }));

import { assertPublicHttpUrl, isPublicIpAddress, readBodyCapped, safeFetch, UnsafeUrlError } from "./safe-fetch";

describe("isPublicIpAddress", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.10", "169.254.169.254", "100.64.0.1", "0.0.0.0",
    "224.0.0.1", "::1", "::", "fc00::1", "fd12:3456::1", "fe80::1", "::ffff:10.0.0.1", "ff02::1", "not-an-ip",
  ])("refuses %s", (address) => {
    expect(isPublicIpAddress(address)).toBe(false);
  });

  it.each(["93.184.216.34", "172.15.0.1", "172.32.0.1", "8.8.8.8", "2606:2800:220:1:248:1893:25c8:1946", "::ffff:93.184.216.34"])("accepts %s", (address) => {
    expect(isPublicIpAddress(address)).toBe(true);
  });
});

describe("assertPublicHttpUrl", () => {
  beforeEach(() => {
    dns.lookup.mockReset().mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
  });

  it.each([
    "file:///etc/passwd",
    "ftp://trail.example/reglement.pdf",
    "http://localhost:3000/",
    "http://127.0.0.1/",
    "http://[::1]/",
    "http://169.254.169.254/latest/meta-data/",
    "https://user:secret@trail.example/",
    "https://trail.example:6379/",
    "http://intranet.local/",
    "pas une adresse",
  ])("refuses %s", async (url) => {
    await expect(assertPublicHttpUrl(url)).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  it("refuses a public name that resolves to a private address", async () => {
    dns.lookup.mockResolvedValue([{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.5", family: 4 }]);

    await expect(assertPublicHttpUrl("https://trail.example/")).rejects.toBeInstanceOf(UnsafeUrlError);
  });

  it("accepts a public site", async () => {
    await expect(assertPublicHttpUrl("https://trail.example/parcours")).resolves.toMatchObject({ hostname: "trail.example" });
  });
});

describe("safeFetch", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    dns.lookup.mockReset().mockResolvedValue([{ address: "93.184.216.34", family: 4 }]);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("follows a redirect to another public page", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "/parcours" } }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));

    const response = await safeFetch("https://trail.example/");

    expect(await response.text()).toBe("ok");
    expect(vi.mocked(fetch).mock.calls.map(([url, init]) => [url, init?.redirect])).toEqual([
      ["https://trail.example/", "manual"],
      ["https://trail.example/parcours", "manual"],
    ]);
  });

  it("stops when a redirect points inside the network", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 301, headers: { location: "http://169.254.169.254/latest/meta-data/" } }));

    await expect(safeFetch("https://trail.example/")).rejects.toBeInstanceOf(UnsafeUrlError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("gives up after too many redirects", async () => {
    vi.mocked(fetch).mockImplementation(async () => new Response(null, { status: 302, headers: { location: "/encore" } }));

    await expect(safeFetch("https://trail.example/")).rejects.toBeInstanceOf(UnsafeUrlError);
  });
});

describe("readBodyCapped", () => {
  it("stops reading at the cap and says the source was longer", async () => {
    const result = await readBodyCapped(new Response("a".repeat(5_000)), 1_000);

    expect(result.bytes.byteLength).toBe(1_000);
    expect(result.truncated).toBe(true);
  });

  it("returns a short body whole", async () => {
    const result = await readBodyCapped(new Response("bonjour"), 1_000);

    expect(new TextDecoder().decode(result.bytes)).toBe("bonjour");
    expect(result.truncated).toBe(false);
  });
});

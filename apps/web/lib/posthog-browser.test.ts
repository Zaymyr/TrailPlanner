import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ consent: true, optedOut: false, calls: [] as unknown[][] }));

vi.mock("./cookies/consent", () => ({ canLoadAnalytics: () => state.consent }));
vi.mock("./posthog-config", () => ({ POSTHOG_HOST: "https://ph.test", POSTHOG_KEY: "key" }));
vi.mock("posthog-js", () => {
  const record = (name: string) => (...args: unknown[]) => {
    state.calls.push([name, ...args]);
  };
  return {
    default: {
      init: record("init"),
      register: record("register"),
      capture: record("capture"),
      identify: record("identify"),
      reset: record("reset"),
      opt_in_capturing: record("opt_in"),
      opt_out_capturing: record("opt_out"),
      has_opted_out_capturing: () => state.optedOut,
    },
  };
});

const load = async () => {
  vi.resetModules();
  return import("./posthog-browser");
};
const names = () => state.calls.map(([name, first]) => (name === "capture" ? `capture:${String(first)}` : name));
const settled = () => vi.waitFor(() => expect(names()).toContain("register"));

describe("posthog browser client", () => {
  beforeEach(() => {
    state.consent = true;
    state.optedOut = false;
    state.calls = [];
  });

  it("replays, in order and with their own time, the events sent while the library loads", async () => {
    const { ensurePostHogBrowserInit, getPostHogBrowserClient, isPostHogBrowserReady } = await load();
    expect(isPostHogBrowserReady()).toBe(false);
    expect(ensurePostHogBrowserInit(true)).toBe(true);
    expect(isPostHogBrowserReady()).toBe(true);
    getPostHogBrowserClient().capture("first", { a: 1 });
    getPostHogBrowserClient().identify("user-1");
    getPostHogBrowserClient().capture("second");
    expect(state.calls).toEqual([]);

    await settled();
    expect(names()).toEqual(["init", "register", "capture:first", "identify", "capture:second"]);
    expect(state.calls[2]).toEqual(["capture", "first", { a: 1 }, { timestamp: expect.any(Date) }]);
  });

  it("starts nothing and keeps nothing without consent", async () => {
    const { ensurePostHogBrowserInit, getPostHogBrowserClient, isPostHogBrowserReady } = await load();
    expect(ensurePostHogBrowserInit(false)).toBe(false);
    getPostHogBrowserClient().capture("ignored");
    expect(isPostHogBrowserReady()).toBe(false);
    expect(state.calls).toEqual([]);
  });

  it("sends nothing when consent is withdrawn during the download", async () => {
    const { ensurePostHogBrowserInit, getPostHogBrowserClient, isPostHogBrowserReady } = await load();
    ensurePostHogBrowserInit(true);
    getPostHogBrowserClient().capture("pending");
    state.consent = false;
    getPostHogBrowserClient().opt_out_capturing();
    await vi.waitFor(() => expect(isPostHogBrowserReady()).toBe(false));
    expect(state.calls).toEqual([]);
  });

  it("lifts a refusal stored on an earlier visit", async () => {
    state.optedOut = true;
    const { ensurePostHogBrowserInit } = await load();
    ensurePostHogBrowserInit(true);
    await vi.waitFor(() => expect(names()).toContain("opt_in"));
  });
});

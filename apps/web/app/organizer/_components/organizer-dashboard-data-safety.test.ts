// @vitest-environment jsdom
import React, { createElement } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  session: { id: "u1", accessToken: "t1" } as { id: string; accessToken: string },
  refresh: (async () => false) as () => Promise<boolean>,
}));

vi.mock("../../hooks/useVerifiedSession", () => ({
  useVerifiedSession: () => ({ session: auth.session, isLoading: false, refresh: auth.refresh }),
}));
vi.mock("next/dynamic", async () => {
  const R = await import("react");
  return {
    default: (loader: () => Promise<React.ComponentType>) => {
      const Lazy = R.lazy(async () => ({ default: await loader() }));
      return (props: object) => R.createElement(R.Suspense, { fallback: "…" }, R.createElement(Lazy, props));
    },
  };
});
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("../../../components/gpx/GpxRouteMap", () => ({ GpxRouteMap: () => null }));

import { clearOrganizerDataCache } from "./dashboard/data-cache";
import { OrganizerDashboard } from "./OrganizerDashboard";

const E1 = "00000000-0000-4000-8000-0000000000e1";
const E2 = "00000000-0000-4000-8000-0000000000e2";
type Call = { method: string; url: string; body?: any; token: string | null };

const race = (eventId: string, group: string, year: number, name: string) => ({
  id: `${eventId}-${group}-${year}`, edition_id: `${eventId}-${year}`, edition_group_id: group, series_name: name, name,
  race_date: `${year}-06-10`, distance_km: 42, elevation_gain_m: 1000, is_live: true, participation_mode: "relay",
  data_status: "complete", organizerDetails: null, aidStationCount: 1, startWaveCount: 0, awardCount: 0, location_text: "Annecy",
});
const edition = (eventId: string, year: number) => ({
  id: `${eventId}-${year}`, event_id: eventId, edition_year: year, start_date: `${year}-06-10`, end_date: `${year}-06-11`,
  is_current: year === 2027, is_visible: true, entitlement: { tier: "signature", status: "active" },
});
const event = (id: string) => ({
  id, name: id === E1 ? "Premier" : "Second", location: "Annecy", race_date: "2027-06-10", is_live: true, organizerDetails: null,
  editions: [edition(id, 2027), edition(id, 2026)],
  races: [race(id, "gA", 2027, "Alpha"), race(id, "gB", 2027, "Beta"), race(id, "gC", 2027, "Gamma"), race(id, "gA", 2026, "Alpha")],
});
const membership = (id: string) => ({
  id, created_at: "x", event_id: id, role: "owner", dashboard_onboarding_completed_at: "x", race_events: { id, name: event(id).name },
});
const RACE = `${E1}-gA-2027`;

let calls: Call[];
let gates: Record<string, Promise<void>>;
let failures: Record<string, number>;
let relayModule: boolean;
let expiredToken: string | null;

const respond = (url: string, method: string, body: any) => {
  if (url.includes("/bootstrap")) {
    return { claims: [], editionRequests: [], publicationRequests: [], memberships: [membership(E1), membership(E2)], event: event(url.includes(E2) ? E2 : E1) };
  }
  if (url.includes("/module-settings")) {
    const editionId = url.split("/")[4];
    const modules = { aid_stations: true, supporter_points: true, relay: relayModule, start_waves: false, awards: false, official_products: false };
    return {
      setupCompletedAt: "x", tier: "signature", featureGrants: [],
      edition: { equipment: true, bib_pickup: true, access: true, services: false, branding: false, sponsors: false, supporter_guide: true },
      races: Object.fromEntries(event(editionId.slice(0, 36)).races.filter((item) => item.edition_id === editionId).map((item) => [item.id, modules])),
    };
  }
  if (url.includes("/publications")) {
    return method === "POST" ? { publishedRaceIds: [RACE] } : { states: [{ raceId: RACE, hasUnpublishedChanges: false }] };
  }
  if (url.endsWith("/aid-stations")) {
    const rows = method === "PUT"
      ? [...body.aidStations].sort((a: any, b: any) => a.distanceKm - b.distanceKm)
        .map((item: any) => ({ id: item.id ?? `new-${item.name}`, name: item.name, km: item.distanceKm }))
      : [{ id: "s1", name: "Ravito", km: 10 }];
    return { aidStations: rows.map((row, order_index) => ({ ...row, order_index, water_available: true, solid_available: true, assistance_allowed: true, notes: "", organizerDetails: null })) };
  }
  if (url.endsWith("/relay-points")) {
    return { relayPoints: method === "PUT" ? body.relayPoints : [{ id: "r1", raceAidStationId: null, name: "Relais 1", distanceKm: 20, handoverTime: "", cutoffTime: "", notes: "" }] };
  }
  if (url.endsWith("/supporter-points")) return { supporterPoints: method === "PUT" ? body.supporterPoints : [] };
  if (/\/api\/organizer\/events\/[^/]+$/.test(url)) {
    const id = url.split("/").pop()!;
    if (method !== "PATCH") return { event: event(id) };
    return { event: { id }, edition: { ...edition(id, 2027), start_date: body.editionStartDate, end_date: body.editionEndDate } };
  }
  return {};
};

const pause = (ms: number) => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)); });
const field = (id: string) => document.getElementById(id) as HTMLInputElement;
const type = (target: HTMLElement, value: string) => act(async () => { fireEvent.change(target, { target: { value } }); });
const stationName = () => screen.queryAllByLabelText(/Nom du ravito/)[0] as HTMLInputElement;
const sent = (method: string, suffix: string) => calls.filter((call) => call.method === method && call.url.endsWith(suffix));
const open = async (props: Parameters<typeof OrganizerDashboard>[0] = {}) => {
  const view = render(createElement(OrganizerDashboard, props));
  await waitFor(() => expect(field("organizer-event-name")).toBeTruthy());
  await pause(50);
  return { rotateToken: async (accessToken: string) => {
    auth.session = { ...auth.session, accessToken };
    await act(async () => { view.rerender(createElement(OrganizerDashboard, props)); });
    await pause(50);
  } };
};
const openStations = async () => {
  await type(field("organizer-workspace-select"), "gA");
  await type(field("organizer-section-select"), "aidStations");
  await waitFor(() => expect(document.body.textContent).toContain("Ravito"));
  await pause(100);
  if (!stationName()) {
    const button = screen.getAllByRole("button").find((item) => /Ravito.*10/.test(item.textContent ?? ""));
    await act(async () => { fireEvent.click(button!); });
  }
  await waitFor(() => expect(stationName()).toBeTruthy());
};
const hold = (key: string) => {
  let release!: () => void;
  gates[key] = new Promise((resolve) => { release = resolve; });
  return async () => { await act(async () => { release(); }); delete gates[key]; await pause(50); };
};

beforeEach(() => {
  vi.stubGlobal("React", React);
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  window.history.replaceState({}, "", "/organizer");
  window.localStorage.clear();
  clearOrganizerDataCache();
  auth.session = { id: "u1", accessToken: "t1" };
  auth.refresh = async () => false;
  calls = [];
  gates = {};
  failures = {};
  relayModule = true;
  expiredToken = null;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    const token = new Headers(init.headers).get("Authorization");
    calls.push({ method, url, body, token });
    await gates[`${method} ${url}`];
    if (expiredToken && token === `Bearer ${expiredToken}`) return new Response("{}", { status: 401 });
    const status = failures[`${method} ${url}`];
    return new Response(JSON.stringify(status ? {} : respond(url, method, body)), { status: status ?? 200 });
  }));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("organizer dashboard never loses what is typed", () => {
  it("keeps the text and the open tab when the session token is renewed", async () => {
    const { rotateToken } = await open();
    await type(field("organizer-event-name"), "Texte en cours");
    const before = calls.length;
    await rotateToken("t2");
    expect(field("organizer-event-name").value).toBe("Texte en cours");
    expect(calls.slice(before)).toEqual([]);
    await waitFor(() => expect(sent("PATCH", E1)).toHaveLength(1), { timeout: 3000 });
    expect(sent("PATCH", E1)[0]).toMatchObject({ body: { name: "Texte en cours" }, token: "Bearer t2" });
  });

  it("stays on the event the organizer opened when the token is renewed", async () => {
    const { rotateToken } = await open({ requestedEventId: E2 });
    await rotateToken("t2");
    expect(field("organizer-event-name").value).toBe("Second");
    await type(field("organizer-event-name"), "Second modifié");
    await waitFor(() => expect(sent("PATCH", E2)).toHaveLength(1), { timeout: 3000 });
    expect(sent("PATCH", E1)).toEqual([]);
  });

  it("renews an expired session and replays the save", async () => {
    await open();
    expiredToken = "t1";
    auth.refresh = async () => { window.localStorage.setItem("trailplanner.accessToken", "t2"); return true; };
    await type(field("organizer-event-name"), "Après expiration");
    await waitFor(() => expect(sent("PATCH", E1).map((call) => call.token)).toEqual(["Bearer t1", "Bearer t2"]), { timeout: 3000 });
    expect(sent("PATCH", E1)[1].body.name).toBe("Après expiration");
  });

  it("keeps the station text typed while its save is running, then saves it", async () => {
    await open();
    await openStations();
    const release = hold(`PUT /api/organizer/races/${RACE}/aid-stations`);
    await type(stationName(), "Col");
    await waitFor(() => expect(sent("PUT", "/aid-stations")).toHaveLength(1), { timeout: 3000 });
    await type(stationName(), "Col de la Forclaz");
    await release();
    expect(stationName().value).toBe("Col de la Forclaz");
    await waitFor(() => expect(sent("PUT", "/aid-stations")).toHaveLength(2), { timeout: 3000 });
    expect(sent("PUT", "/aid-stations")[1].body.aidStations[0]).toMatchObject({ id: "s1", name: "Col de la Forclaz" });
    expect(stationName().value).toBe("Col de la Forclaz");
  });

  it("keeps a date typed while the event is being saved", async () => {
    await open();
    const release = hold(`PATCH /api/organizer/events/${E1}`);
    await type(field("organizer-event-name"), "Nouveau nom");
    await waitFor(() => expect(sent("PATCH", E1)).toHaveLength(1), { timeout: 3000 });
    await type(field("organizer-edition-end-date"), "2027-06-13");
    await release();
    expect(field("organizer-edition-end-date").value).toBe("2027-06-13");
    await waitFor(() => expect(sent("PATCH", E1)).toHaveLength(2), { timeout: 3000 });
    expect(sent("PATCH", E1)[1].body.editionEndDate).toBe("2027-06-13");
  });
});

describe("organizer dashboard never saves a list it did not load", () => {
  it("loads the relays of the other edition before its points can be saved", async () => {
    await open();
    await openStations();
    await type(field("organizer-event-edition-select"), "2026");
    await pause(100);
    await openStations();
    await type(stationName(), "Ravito 2026");
    await waitFor(() => expect(sent("PUT", "gA-2026/relay-points")).toHaveLength(1), { timeout: 3000 });
    expect(sent("GET", "gA-2026/relay-points")).toHaveLength(1);
    expect(sent("PUT", "gA-2026/relay-points")[0].body.relayPoints).toMatchObject([{ id: "r1" }]);
  });

  it("saves nothing while the relays could not be loaded", async () => {
    failures[`GET /api/organizer/races/${RACE}/relay-points`] = 502;
    await open();
    await type(field("organizer-workspace-select"), "gA");
    await type(field("organizer-section-select"), "aidStations");
    await pause(1200);
    expect(calls.filter((call) => call.method === "PUT")).toEqual([]);
    // One failure must not turn into a request loop.
    expect(sent("GET", "/relay-points").length).toBeLessThanOrEqual(2);
    expect(document.body.textContent).toContain("Impossible de charger tous les points de course");
  });

  it("neither reads nor writes relays when their section is off", async () => {
    relayModule = false;
    await open();
    await openStations();
    await type(stationName(), "Sans relais");
    await waitFor(() => expect(sent("PUT", "/aid-stations")).toHaveLength(1), { timeout: 3000 });
    await pause(50);
    expect(calls.filter((call) => call.url.endsWith("/relay-points"))).toEqual([]);
  });
});

describe("organizer dashboard requests", () => {
  it("reads the publication state of the edition once, not once per format", async () => {
    await open();
    expect(calls.filter((call) => call.url.includes("/publications")).map((call) => call.url))
      .toEqual([`/api/organizer/editions/${E1}-2027/publications`]);
    await type(field("organizer-event-name"), "Nouveau nom");
    await waitFor(() => expect(sent("PATCH", E1)).toHaveLength(1), { timeout: 3000 });
    await waitFor(() => expect(sent("GET", "/publications")).toHaveLength(2), { timeout: 4000 });
  });

  it("publishes once after a payment, even when the tab changes meanwhile", async () => {
    window.history.replaceState({}, "", `/organizer?organizerPayment=success&editionId=${E1}-2027&targetTier=signature&publishAfterPayment=1`);
    const release = hold(`POST /api/organizer/editions/${E1}-2027/publications`);
    await open();
    await waitFor(() => expect(sent("POST", "/publications")).toHaveLength(1), { timeout: 3000 });
    await type(field("organizer-workspace-select"), "gA");
    await pause(100);
    await release();
    expect(sent("POST", "/publications")).toHaveLength(1);
    expect(window.location.search).not.toContain("organizerPayment");
  });
});

describe("organizer dashboard says what it knows", () => {
  const start = () => render(createElement(OrganizerDashboard));

  it("never announces an account without race while the account is loading", async () => {
    const release = hold("GET /api/organizer/bootstrap");
    start();
    expect(screen.getByRole("status").textContent).toContain("Chargement de ton espace organisateur");
    expect(screen.queryByText(/encore rattachée à ce compte/)).toBeNull();
    await release();
    await waitFor(() => expect(field("organizer-event-name").value).toBe("Premier"));
  });

  it("offers to retry when the account could not be loaded", async () => {
    failures["GET /api/organizer/bootstrap"] = 500;
    start();
    const retry = await screen.findByRole("button", { name: "Réessayer" });
    expect(screen.getByRole("alert").textContent).toBe("Impossible de charger le compte organisateur.");
    expect(screen.queryByText(/encore rattachée à ce compte/)).toBeNull();
    failures = {};
    fireEvent.click(retry);
    await waitFor(() => expect(field("organizer-event-name").value).toBe("Premier"));
  });

  it("names the sections dialog and shows the name of the supporters field", async () => {
    await open();
    fireEvent.click(screen.getAllByRole("button", { name: "Gérer les sections" })[0]);
    const dialog = await screen.findByRole("dialog", { name: "Sections du Livret coureur" });
    fireEvent.keyDown(dialog, { key: "Escape" });
    await openStations();
    expect(screen.getByText("Accès des accompagnants", { selector: "legend" }).className).not.toContain("sr-only");
  });

  it("keeps deletions out of sight until they are asked for", async () => {
    await open();
    fireEvent.click(screen.getByText("Actions", { selector: "summary" }));
    expect(screen.queryByText("Supprimer l’événement")).toBeNull();
    fireEvent.click(screen.getByText("Supprimer…"));
    fireEvent.click(screen.getByText("Supprimer l’événement"));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });
});

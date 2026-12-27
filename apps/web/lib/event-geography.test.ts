import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ invalidate: vi.fn() }));
vi.mock("./public-race-cache", () => ({ invalidatePublicRaceCache: mocks.invalidate }));

import {
  buildGeographyPatch,
  fillMissingEventGeography,
  getCommuneTarget,
  matchCommune,
  type Commune,
  type EventToLocate,
} from "./event-geography";

const departments = [
  { nom: "Nièvre", code: "58" },
  { nom: "Haute-Savoie", code: "74" },
  { nom: "Val-d'Oise", code: "95" },
  { nom: "La Réunion", code: "974" },
];

const event = (values: Partial<EventToLocate> = {}): EventToLocate => ({
  id: "11111111-1111-4111-8111-111111111111",
  name: "La Comblorane",
  location: "Combloux, Haute-Savoie, France",
  location_city: null,
  location_city_code: null,
  location_department: null,
  location_department_code: null,
  location_region: null,
  location_region_code: null,
  location_country: null,
  location_country_code: null,
  ...values,
});

const commune = (nom: string, code: string, coordinates: [number, number] = [6.6426, 45.8969]): Commune => ({
  nom,
  code,
  centre: { coordinates },
  departement: { nom: "Haute-Savoie", code: "74" },
  region: { nom: "Auvergne-Rhône-Alpes", code: "84" },
});

describe("getCommuneTarget", () => {
  it("uses the curated city and finds the department code from its name", () => {
    expect(
      getCommuneTarget(event({ location_city: "Cergy", location_department: "Val-d’Oise", location_country_code: "FR" }), departments),
    ).toEqual({ city: "Cergy", cityCode: null, departmentCode: "95" });
  });

  it.each([
    ["Bibracte, 58370 Glux-en-Glenne, France", { city: "Glux-en-Glenne", cityCode: null, departmentCode: "58" }],
    ["12 rue du Port, 97434 Saint-Paul, France", { city: "Saint-Paul", cityCode: null, departmentCode: "974" }],
    ["Combloux, Haute-Savoie, Auvergne-Rhône-Alpes, France", { city: "Combloux", cityCode: null, departmentCode: "74" }],
  ])("reads the explicit label %s", (location, expected) => {
    expect(getCommuneTarget(event({ location }), departments)).toEqual(expected);
  });

  it.each([
    null,
    "Combloux",
    "Combloux, France",
    "Combloux, Haute-Savoie",
    "Oz-en-Oisans, Alpes, France",
    "58370 Glux-en-Glenne, 74920 Combloux, France",
    "20250 Corte, France",
  ])("does not guess from %s", (location) => {
    expect(getCommuneTarget(event({ location }), departments)).toBeNull();
  });

  it("ignores foreign events", () => {
    expect(getCommuneTarget(event({ location_country_code: "CH", location_city: "Zermatt" }), departments)).toBeNull();
  });
});

describe("matchCommune", () => {
  const target = { city: "Saint Gervais les bains", cityCode: null, departmentCode: "74" };

  it("ignores accents, case and punctuation only", () => {
    expect(matchCommune(target, [commune("Saint-Gervais-les-Bains", "74236")])?.code).toBe("74236");
    expect(matchCommune({ ...target, city: "Saint-Gervais" }, [commune("Saint-Gervais-les-Bains", "74236")])).toBeNull();
  });

  it("never lets a stored postcode point to another commune", () => {
    const communes = [commune("Saint-Agrève", "07204"), commune("Talencieux", "07317")];
    expect(matchCommune({ city: "Saint-Agrève", cityCode: "07317", departmentCode: "07" }, communes)?.code).toBe("07204");
    expect(matchCommune({ city: "Lieu inconnu", cityCode: "07317", departmentCode: "07" }, communes)).toBeNull();
  });

  it("rejects an ambiguous name unless the INSEE code separates the two", () => {
    const twins = [commune("Passy", "1"), commune("Passy", "2")];
    expect(matchCommune({ ...target, city: "Passy" }, twins)).toBeNull();
    expect(matchCommune({ ...target, city: "Passy", cityCode: "2" }, twins)?.code).toBe("2");
  });
});

describe("buildGeographyPatch", () => {
  it("keeps curated names, corrects a postcode and reads coordinates as longitude, latitude", () => {
    expect(
      buildGeographyPatch(event({ location_region: "Région saisie", location_city_code: "74920" }), commune("Combloux", "74083")),
    ).toMatchObject({
      location_city_code: "74083",
      location_latitude: 45.8969,
      location_longitude: 6.6426,
      location_region: "Région saisie",
      location_region_code: "84",
      location_country_code: "FR",
    });
  });
});

describe("fillMissingEventGeography", () => {
  const config = { supabaseUrl: "https://db.test", supabaseServiceRoleKey: "service" };
  const fetchMock = vi.fn();
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  const mockNetwork = (events: EventToLocate[], options: { patched?: unknown; communesStatus?: number } = {}) => {
    fetchMock.mockImplementation(async (input: string, init?: RequestInit) => {
      const url = String(input);
      if (init?.method === "PATCH") return json(options.patched ?? [{ id: events[0].id }]);
      if (url.includes("/race_events")) return json(url.includes("id=gt.") ? [] : events);
      if (url.includes("/communes")) return json([commune("Combloux", "74083")], options.communesStatus);
      return json(departments);
    });
  };
  const patches = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH");

  beforeEach(() => vi.stubGlobal("fetch", fetchMock));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fetchMock.mockReset();
    mocks.invalidate.mockReset();
  });

  it("fills an exact match, guards the write and refreshes the public catalog", async () => {
    mockNetwork([event()]);
    await expect(fillMissingEventGeography(config)).resolves.toMatchObject({ scanned: 1, updated: 1, unresolved: [] });

    const url = new URL(String(patches()[0][0]));
    expect(url.searchParams.get("location_latitude")).toBe("is.null");
    expect(url.searchParams.get("location")).toBe("eq.Combloux, Haute-Savoie, France");
    expect(url.searchParams.get("location_city")).toBe("is.null");
    expect(JSON.parse(String(patches()[0][1].body))).not.toHaveProperty("location");
    expect(mocks.invalidate).toHaveBeenCalledOnce();
  });

  it("reports an unknown commune without writing", async () => {
    mockNetwork([event({ location: "Valmorel, Haute-Savoie, France" })]);
    const result = await fillMissingEventGeography(config);
    expect(result.unresolved).toMatchObject([{ reason: "no_exact_commune" }]);
    expect(patches()).toHaveLength(0);
    expect(mocks.invalidate).not.toHaveBeenCalled();
  });

  it("counts a row changed in the meantime as skipped", async () => {
    mockNetwork([event()], { patched: [] });
    await expect(fillMissingEventGeography(config)).resolves.toMatchObject({ updated: 0, skipped: 1 });
  });

  it("reports an unavailable register", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mockNetwork([event()], { communesStatus: 503 });
    const result = await fillMissingEventGeography(config);
    expect(result.unresolved).toMatchObject([{ reason: "department_unavailable" }]);
  });

  it("ignores a commune without a centre", async () => {
    mockNetwork([event()]);
    const network = fetchMock.getMockImplementation();
    fetchMock.mockImplementation(async (input: string, init?: RequestInit) =>
      String(input).includes("/communes")
        ? json([{ ...commune("Autre", "74001"), centre: undefined }, commune("Combloux", "74083")])
        : network?.(input, init),
    );
    await expect(fillMissingEventGeography(config)).resolves.toMatchObject({ updated: 1 });
  });

  it("does not call the register when nothing is missing", async () => {
    mockNetwork([]);
    await fillMissingEventGeography(config);
    expect(fetchMock.mock.calls.some(([url]) => String(url).includes("geo.api.gouv.fr"))).toBe(false);
  });
});

import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

const photonFeature = (properties: Record<string, string>, coordinates: [number, number]) => ({
  type: "Feature",
  geometry: { type: "Point", coordinates },
  properties: { countrycode: "FR", country: "France", ...properties },
});

const bibracte = photonFeature(
  { name: "Bibracte", street: "Route Jacques-Gabriel Bulliot", postcode: "71990", city: "Saint-Léger-sous-Beuvray", osm_key: "tourism", osm_value: "museum" },
  [4.0225, 46.9227],
);

const nominatimRow = {
  display_name: "Bibracte, Route Jacques-Gabriel Bulliot, 71990 Saint-Léger-sous-Beuvray, France",
  lat: "46.92271",
  lon: "4.02251",
  importance: 0.3,
  place_rank: 30,
  class: "tourism",
  type: "museum",
  address: { tourism: "Bibracte", village: "Saint-Léger-sous-Beuvray" },
};

const search = (query: string, ip: string) =>
  GET(new NextRequest(`http://localhost/api/location-search?q=${encodeURIComponent(query)}`, { headers: { "x-forwarded-for": ip } }));

const mockProviders = (photon: () => Response, nominatim: () => Response) =>
  vi.stubGlobal("fetch", vi.fn(async (input: URL | string) =>
    String(input).startsWith("https://photon.komoot.io/") ? photon() : nominatim()));

describe("GET /api/location-search", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("finds a named place through Photon, outside the country filter dropped, and merges duplicates", async () => {
    mockProviders(
      () => Response.json({ features: [bibracte, photonFeature({ name: "Bibracte", city: "Madrid", countrycode: "ES", osm_key: "shop" }, [-3.7, 40.4])] }),
      () => Response.json([nominatimRow]),
    );

    const response = await search("bibracte", "10.0.0.1");
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.suggestions).toHaveLength(1);
    expect(body.suggestions[0]).toMatchObject({
      label: "Bibracte, Route Jacques-Gabriel Bulliot, 71990 Saint-Léger-sous-Beuvray, France",
      subtitle: "museum",
    });
    expect(body.suggestions[0].lat).toBeCloseTo(46.9227, 3);
    expect(body.suggestions[0].lng).toBeCloseTo(4.0225, 3);
  });

  it("still answers from Nominatim when Photon is down", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mockProviders(() => new Response("down", { status: 503 }), () => Response.json([nominatimRow]));

    const body = await (await search("bibracte", "10.0.0.2")).json();

    expect(body.suggestions.map((suggestion: { label: string }) => suggestion.label)).toEqual([nominatimRow.display_name]);
  });

  it("returns 502 only when both providers fail", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mockProviders(() => new Response("down", { status: 503 }), () => new Response("down", { status: 503 }));

    const response = await search("bibracte", "10.0.0.3");

    expect(response.status).toBe(502);
  });
});

const commune = (nom: string, departement: string, population: number, coordinates: [number, number]) => ({
  nom,
  code: "00000",
  population,
  centre: { type: "Point", coordinates },
  departement: { code: "00", nom: departement },
});

describe("GET /api/location-search?kind=town", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const searchTown = async (query: string, ip: string, register: () => Response, photon: () => Response) => {
    const calls: URL[] = [];
    vi.stubGlobal("fetch", vi.fn(async (input: URL | string) => {
      const url = new URL(String(input));
      calls.push(url);
      return url.hostname === "geo.api.gouv.fr" ? register() : photon();
    }));
    const response = await GET(new NextRequest(
      `http://localhost/api/location-search?kind=town&q=${encodeURIComponent(query)}`,
      { headers: { "x-forwarded-for": ip } },
    ));
    const body = (await response.json()) as { suggestions: Array<{ label: string; subtitle: string | null; lat: number; lng: number }> };
    return { response, suggestions: body.suggestions, calls };
  };

  const town = (name: string, countrycode: string, county: string, osm_value = "city") =>
    photonFeature({ name, countrycode, country: countrycode === "CH" ? "Suisse" : "France", county, osm_key: "place", osm_value }, [6.63, 46.52]);

  it("ranks French communes by match then population, keeps homonyms and never asks Nominatim", async () => {
    const { suggestions, calls } = await searchTown("saint-denis", "10.0.1.1",
      () => Response.json([
        commune("Saint-Denis", "Aude", 523, [2.2, 43.4]),
        commune("Saint-Denis", "Seine-Saint-Denis", 149_077, [2.36, 48.93]),
      ]),
      () => Response.json({ features: [town("Saint-Denis", "FR", "Seine-Saint-Denis")] }),
    );

    expect(suggestions.map((suggestion) => suggestion.subtitle)).toEqual(["Seine-Saint-Denis", "Aude"]);
    expect(suggestions[0]).toMatchObject({ label: "Saint-Denis", lat: 48.93, lng: 2.36 });
    expect(calls.some((url) => url.hostname.includes("nominatim"))).toBe(false);
  });

  it("adds towns of the neighbouring countries and drops anything that is not a town", async () => {
    const { suggestions } = await searchTown("lausanne", "10.0.1.2",
      () => Response.json([]),
      () => Response.json({ features: [
        photonFeature({ name: "Lausanne", countrycode: "CH", country: "Suisse", osm_key: "railway", osm_value: "station" }, [6.62, 46.51]),
        town("Lausanne", "CH", "District de Lausanne"),
      ] }),
    );

    expect(suggestions).toEqual([expect.objectContaining({ label: "Lausanne", subtitle: "District de Lausanne, Suisse" })]);
  });

  it("searches postcodes and expands the usual « St » abbreviation", async () => {
    const empty = () => Response.json([]);
    const postcode = await searchTown("74000", "10.0.1.3", empty, () => Response.json({ features: [] }));
    const saint = await searchTown("St Etienne", "10.0.1.4", empty, () => Response.json({ features: [] }));
    const register = (calls: URL[]) => calls.find((url) => url.hostname === "geo.api.gouv.fr");

    expect(register(postcode.calls)?.searchParams.get("codePostal")).toBe("74000");
    expect(register(postcode.calls)?.searchParams.has("nom")).toBe(false);
    expect(register(saint.calls)?.searchParams.get("nom")).toBe("saint Etienne");
  });

  it("falls back on the other provider and answers 502 only when both fail", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const down = () => new Response("down", { status: 503 });

    const withoutRegister = await searchTown("annecy", "10.0.1.5", down, () => Response.json({ features: [town("Annecy", "FR", "Haute-Savoie")] }));
    const withoutAny = await searchTown("annecy", "10.0.1.6", down, down);

    expect(withoutRegister.suggestions.map((suggestion) => suggestion.label)).toEqual(["Annecy"]);
    expect(withoutAny.response.status).toBe(502);
  });
});

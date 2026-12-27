import { describe, expect, it } from "vitest";

import { ORGANIZER_MODULES, type OrganizerModuleKey } from "./organizer-modules";
import { extractTextLinks } from "./public-racebook-text";
import { buildPublicRacebook, resolveLivretCourseTabs, type PublishedRacebookSource } from "./public-racebook-view";

const allModules = (overrides: Partial<Record<OrganizerModuleKey, boolean>> = {}) =>
  ({ ...Object.fromEntries(ORGANIZER_MODULES.map((module) => [module.key, true])), ...overrides }) as Record<OrganizerModuleKey, boolean>;

const location = (label: string, googleMapsUrl: string | null = null) => ({ label, lat: 46.08, lng: 6.72, googleMapsUrl, source: "manual" });

const source = (overrides: Partial<PublishedRacebookSource> = {}): PublishedRacebookSource => ({
  publishedAt: "2026-12-02T08:00:00.000Z",
  modules: allModules(),
  raceRow: {
    id: "73afcbc4-dcaa-4753-9996-e2180fa9ec4c",
    name: "Ultra des Cimes",
    distance_km: 82.3,
    elevation_gain_m: 5120,
    elevation_loss_m: 5120,
    race_date: "2026-12-02",
    participation_mode: "solo_and_relay",
    organizer_details: {
      schedule: { startTime: "06:00", finishCutoffTime: "23:30", cutoffNote: "Barrières : La Golèse 08:30." },
      mandatoryEquipment: {
        overrideEnabled: true,
        items: [
          { id: "phone", label: "Téléphone chargé", required: true, cold: false, heat: false, note: "Mode économie d’énergie." },
          { id: "poles", label: "Bâtons de trail", required: false, cold: false, heat: false, note: null },
          { id: "warm", label: "Bonnet et gants", required: false, cold: true, heat: false, note: null },
        ],
        note: "Sac de délestage au km 39.",
      },
      access: {
        overrideEnabled: true,
        startAddress: "Place du Gros Tilleul, 74340 Samoëns",
        finishAddress: "place du gros tilleul,  74340 samoëns",
        startLocation: location("Arche de départ", "https://maps.example.com/start"),
        finishLocation: location("Arche d’arrivée"),
        officialParkings: "Parking ultra réservé au P1.",
        shuttles: "Navettes P1 → départ.",
        shuttleSchedule: "Toutes les 10 min.",
        roadRestrictions: "Accès interdit à la Golèse.",
        mapUrl: "https://maps.example.com/general",
        note: "Dépose-minute à Joux Plane.",
        enabledSections: { officialParkings: true, shuttles: true, roadRestrictions: true, mapUrl: false, runnerInfo: false },
      },
      runnerInfo: { rules: "Solo ou relais à trois." },
    },
    race_events: {
      id: "7a110000-0000-4000-8000-000000000001",
      name: "Trail TST",
      organizer_details: {
        emergencyContact: { name: "PC course", phone: "112" },
        services: { partners: "Produits Baouw.", lastMinuteMessage: "Départ retardé de 30 min." },
        bibPickup: {
          locations: [{
            location: "Salle du Criou",
            locationDetails: location("Salle du Criou, Samoëns"),
            slots: [
              { date: "2026-12-01", startTime: "15:00", endTime: "20:00" },
              { date: "2026-12-01", startTime: "03:00", endTime: "07:00" },
              { date: "2026-12-02", startTime: "06:30", endTime: "08:30" },
            ],
          }],
          requiredDocuments: "Pièce d’identité et QR code d’inscription.",
          thirdPartyPickupAllowed: false,
          thirdPartyPickupConditions: "Avec procuration.",
          equipmentCheck: true,
          note: "Dossard nominatif.",
        },
      },
    },
  },
  stationRows: [
    {
      id: "station-2", name: "Base de vie de Bostan", km: 39, order_index: 1, water_available: true, solid_available: true, assistance_allowed: true, notes: "Repas chaud.",
      organizer_details: { cutoffTime: "14:30", dropBagAvailable: true, cumulativeElevationGainM: 2540, cumulativeElevationLossM: 2033, supportersAccess: "allowed", organizerNote: "Sac disponible à l’entrée." },
      race_aid_station_products: [
        { id: "product-2", notes: null, order_index: 1, products: { name: "Barre Crunchy", brand: "Baouw" } },
        { id: "product-1", notes: "Purée salée.", order_index: 0, products: { name: "Purée Cari", brand: "Baouw" } },
      ],
    },
    {
      id: "station-1", name: "La Golèse", km: 12, order_index: 0, water_available: true, solid_available: false, assistance_allowed: false,
      organizer_details: { cutoffTime: "08:30", cumulativeElevationGainM: 1467, cumulativeElevationLossM: 0 },
    },
  ],
  relayPointRows: [],
  startWaveRows: [{ id: "wave-1", name: "Départ commun", start_time: "06:00:00", eligibility_type: "all", order_index: 0 }],
  awardRows: [{ id: "award-1", category_label: "Scratch femmes et hommes", audience: "mixed", place_from: 1, place_to: 3, podium_time: "22:00:00", podium_location: "Village arrivée" }],
  editionServiceRows: [
    { id: "service-1", service_type: "restaurant", name: "La Table du Criou", address: "1 rue du Criou", latitude: 46.09, longitude: 6.73, phone: "04 50 00 00 00", order_index: 0 },
  ],
  ...overrides,
});

describe("buildPublicRacebook", () => {
  it("groups the gear like the app: required, recommended, then weather-dependent items", () => {
    const { gear } = buildPublicRacebook(source());

    expect(gear.required.map((item) => item.label)).toEqual(["Téléphone chargé"]);
    expect(gear.recommended.map((item) => item.label)).toEqual(["Bâtons de trail"]);
    expect(gear.weather).toEqual([expect.objectContaining({ label: "Bonnet et gants", cold: true })]);
    expect(gear.notes).toEqual(["Sac de délestage au km 39."]);
  });

  it("groups bib pickup slots by day and only lists the rules that apply", () => {
    const { bib } = buildPublicRacebook(source());

    expect(bib.locations).toEqual([expect.objectContaining({
      name: "Salle du Criou",
      mapsUrl: expect.stringContaining("google.com/maps/search"),
      days: [
        { key: "2026-12-01", label: "Mar. 1 déc.", timeRanges: ["15:00 – 20:00", "03:00 – 07:00"] },
        { key: "2026-12-02", label: "Mer. 2 déc.", timeRanges: ["06:30 – 08:30"] },
      ],
    })]);
    expect(bib.documents).toEqual(["Pièce d’identité et QR code d’inscription."]);
    // Third-party pickup is refused: neither the mention nor its conditions are shown.
    expect(bib.rules).toEqual(["Contrôle matériel prévu", "Dossard nominatif."]);
  });

  const withSchedule = (schedule: Record<string, unknown>) => {
    const base = source();
    const organizerDetails = base.raceRow.organizer_details as Record<string, unknown>;
    return source({ raceRow: { ...base.raceRow, organizer_details: { ...organizerDetails, schedule } } });
  };

  it("keeps the day of the finish chosen by the organizer", () => {
    const racebook = buildPublicRacebook(withSchedule({
      startTime: "05:00", finishCutoffTime: "12:00", finishCutoffDayOffset: 2, cutoffNote: "31 h max",
    }));
    expect(racebook.finishCutoff).toBe("J+2 · 12:00");
    expect(racebook.maximumDuration).toBe("55 h 00");
  });

  it("reads the day of the finish in the maximum time of the organizer", () => {
    const racebook = buildPublicRacebook(withSchedule({
      startTime: "22:00", finishCutoffTime: "16:00", cutoffNote: "66 h max",
    }));
    expect(racebook.maximumDuration).toBe("66 h 00");
    expect(racebook.finishCutoff).toBe("J+3 · 16:00");
    expect(racebook.course.aidStations.at(-1)).toEqual(expect.objectContaining({ kind: "finish", clock: "J+3 · 16:00" }));
  });

  it("builds the ravito chronology from start to finish with official cutoffs, legs and products", () => {
    const racebook = buildPublicRacebook(source());
    const [start, first, second, finish] = racebook.course.aidStations;

    expect(racebook.startTime).toBe("06:00");
    // Forecast point of each row, so the weather can be shown inside it.
    expect(racebook.course.aidStations.map((station) => station.weatherPointId)).toEqual(["start", "aid-0", "aid-1", "finish"]);
    expect(racebook.maximumDuration).toBe("17 h 30");
    expect(start).toEqual(expect.objectContaining({ kind: "start", clock: "06:00", leg: null }));
    expect(first).toEqual(expect.objectContaining({ name: "La Golèse", clock: "08:30", services: ["Eau"] }));
    expect(first!.leg).toEqual({ fromName: null, distanceKm: 12, gainM: 1467, lossM: 0 });
    expect(second!.leg).toEqual({ fromName: "La Golèse", distanceKm: 27, gainM: 1073, lossM: 2033 });
    expect(second!.services).toEqual(["Eau", "Nourriture", "Assistance", "Sac d'allègement"]);
    expect(second!.products.map((product) => product.label)).toEqual(["Baouw · Purée Cari", "Baouw · Barre Crunchy"]);
    expect(second!.note).toBe("Sac disponible à l’entrée.");
    expect(finish).toEqual(expect.objectContaining({ kind: "finish", km: 82.3, clock: "23:30" }));
  });

  it("offers the course sub-tabs in the app order and hides the ones without content", () => {
    const racebook = buildPublicRacebook(source());

    expect(resolveLivretCourseTabs(racebook, true)).toEqual(["route", "start-waves", "aid-stations", "awards"]);
    expect(resolveLivretCourseTabs(racebook, false)).toEqual(["start-waves", "aid-stations", "awards"]);
    expect(racebook.course.awards).toEqual([{ time: "22:00", items: [expect.objectContaining({ label: "Scratch femmes et hommes", audience: "mixed" })] }]);
    expect(racebook.course.constraints).toEqual(["Barrières : La Golèse 08:30."]);
  });

  it("merges an identical start and finish address and honours the organizer's access switches", () => {
    const { access, runnerInfoLines } = buildPublicRacebook(source());

    expect(access.locations).toEqual([expect.objectContaining({ key: "start-finish", mapsUrl: "https://maps.example.com/start" })]);
    expect(access.priorityItems.map((item) => item.value)).toEqual(["Dépose-minute à Joux Plane.", "Accès interdit à la Golèse."]);
    expect(access.transports).toEqual([
      { key: "parking", title: "Parkings", lines: ["Parking ultra réservé au P1."], schedule: null },
      { key: "shuttles", title: "Navettes", lines: ["Navettes P1 → départ."], schedule: "Toutes les 10 min." },
    ]);
    // Switched off by the organizer: the general map and the « Infos coureur » block.
    expect(access.generalMapUrl).toBeNull();
    expect(runnerInfoLines).toEqual([]);
  });

  it("renders structured parkings and shuttle lines as blocks, without raw URLs in the text", () => {
    const base = source();
    const raceDetails = base.raceRow.organizer_details as Record<string, Record<string, unknown>>;
    const { access } = buildPublicRacebook(source({
      raceRow: {
        ...base.raceRow,
        organizer_details: {
          ...raceDetails,
          access: {
            ...raceDetails.access,
            parkings: [{ id: "p1", name: "Parking P1", location: location("Route du lac", "https://maps.example.com/p1"), capacity: 300, paid: false, note: null }],
            shuttleLines: [{ id: "s1", from: location("Parking P1", "https://maps.example.com/p1"), to: location("Départ"), days: ["2026-12-02"], startTime: "05:00", endTime: null, frequencyMinutes: 15, bookingUrl: null, free: true, note: null }],
          },
        },
      },
    }));

    const [parking, shuttles] = access.transports;
    expect(parking).toEqual(expect.objectContaining({ key: "parking", lines: [] }));
    expect(parking!.blocks).toEqual([expect.objectContaining({
      title: "Parking P1",
      rows: [{ kind: "address", value: "Route du lac" }, { kind: "capacity", value: "300 places" }, { kind: "price", value: "Gratuit" }],
      actions: [expect.objectContaining({ label: "Ouvrir dans Maps", url: "https://maps.example.com/p1" })],
    })]);
    expect(shuttles!.schedule).toBeNull();
    expect(shuttles!.blocks![0]!.rows.map((row) => row.value)).toEqual(["mer. 2 déc.", "Dès 05:00", "Toutes les 15 min", "Gratuite"]);
    expect(JSON.stringify(access.transports.map((transport) => transport.lines))).not.toContain("https://");
  });

  it("lists structured services by category with the free-text sections that remain", () => {
    const { services } = buildPublicRacebook(source());

    expect(services.groups).toEqual([{
      category: "restaurant",
      services: [expect.objectContaining({ name: "La Table du Criou", phoneUrl: "tel:0450000000", directionsUrl: expect.stringContaining("destination=46.09,6.73") })],
    }]);
    expect(services.groups[0]!.services[0]!.distanceKm).toBeGreaterThan(0);
    expect(services.legacySections).toEqual([{ title: "Partenaires", value: "Produits Baouw." }]);
  });

  it("hides every section whose module is not published", () => {
    const racebook = buildPublicRacebook(source({
      modules: allModules({ equipment: false, bib_pickup: false, access: false, services: false, aid_stations: false, start_waves: false, awards: false }),
    }));

    expect(racebook.gear).toEqual({ required: [], recommended: [], weather: [], notes: [] });
    expect(racebook.bib).toEqual({ locations: [], fallbackSchedule: null, documents: [], rules: [] });
    expect(racebook.access).toEqual({ locations: [], priorityItems: [], transports: [], generalMapUrl: null });
    expect(racebook.services).toEqual({ groups: [], legacySections: [] });
    expect(resolveLivretCourseTabs(racebook, true)).toEqual(["route"]);
  });

  it("never carries the emergency contact or the last-minute message", () => {
    const serialized = JSON.stringify(buildPublicRacebook(source()));

    expect(serialized).not.toContain("PC course");
    expect(serialized).not.toContain("Départ retardé");
  });
});

describe("extractTextLinks", () => {
  it("separates a booking link from the organizer wording", () => {
    expect(extractTextLinks("P1 → Départ · 02:30–03:30 · https://navette.example.com/reserver · Gratuite")).toEqual({
      text: "P1 → Départ · 02:30–03:30 · Gratuite",
      links: ["https://navette.example.com/reserver"],
    });
    expect(extractTextLinks("Parking du col")).toEqual({ text: "Parking du col", links: [] });
  });
});

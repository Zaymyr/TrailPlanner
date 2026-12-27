// @vitest-environment jsdom

import { createElement } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CatalogLocation } from "../catalog-location";
import { CatalogLocationField } from "./CatalogLocationField";

vi.hoisted(async () => {
  (globalThis as { React?: unknown }).React = await import("react");
});

const annecy = { label: "Annecy", subtitle: "Haute-Savoie", lat: 45.902412, lng: 6.126444 };

/** The catalogue form around the field; `submitted` receives what the browser would put in the URL. */
const renderField = (location: CatalogLocation | null = null) => {
  const submitted = vi.fn();
  render(createElement(
    "form",
    {
      onSubmit: (event: React.FormEvent<HTMLFormElement>) => {
        if (event.nativeEvent.defaultPrevented) return;
        event.preventDefault();
        submitted(Object.fromEntries(new FormData(event.currentTarget)));
      },
    },
    createElement("input", { name: "q", defaultValue: "ultra" }),
    createElement(CatalogLocationField, { location, fieldClassName: "" }),
    createElement("button", { type: "submit" }, "Rechercher"),
  ));
  return submitted;
};

const stubTowns = (respond: () => Response) => {
  const fetchMock = vi.fn(async (_input: string) => respond());
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

const stubPosition = (getCurrentPosition: Geolocation["getCurrentPosition"]) => {
  const spy = vi.fn(getCurrentPosition);
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: spy } });
  return spy;
};

const field = () => screen.getByRole("combobox", { name: "Autour d’une ville" }) as HTMLInputElement;
const typeTown = (value: string) => {
  fireEvent.focus(field());
  fireEvent.change(field(), { target: { value } });
};

beforeEach(() => stubTowns(() => Response.json({ suggestions: [annecy] })));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "geolocation");
});

describe("CatalogLocationField", () => {
  it("asks for the position only on click and sends it rounded to 0.1 degree", () => {
    const getCurrentPosition = stubPosition((success) => success({ coords: { latitude: 45.899247, longitude: 6.129384 } } as GeolocationPosition));
    const submitted = renderField();
    expect(getCurrentPosition).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Près de moi" }));

    expect(submitted).toHaveBeenCalledTimes(1);
    expect(submitted).toHaveBeenCalledWith({ q: "ultra", rayon: "100", lieu: "Ma position", lat: "45.9", lng: "6.1" });
  });

  it("explains a refused position and hands over to the town field", () => {
    stubPosition((_success, failure) => failure?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError));
    const submitted = renderField();

    fireEvent.click(screen.getByRole("button", { name: "Près de moi" }));

    expect(screen.getByRole("status").textContent).toContain("Position non partagée");
    expect(document.activeElement).toBe(field());
    expect(submitted).not.toHaveBeenCalled();
  });

  it("searches around the town picked in the list", async () => {
    const submitted = renderField();
    typeTown("anne");
    fireEvent.click(await screen.findByRole("option", { name: /Annecy/ }));

    expect(submitted).toHaveBeenCalledWith({ q: "ultra", rayon: "100", lieu: "Annecy", lat: "45.9", lng: "6.13" });
  });

  it("resolves a town that was typed but not picked, instead of dropping it", async () => {
    const submitted = renderField();
    typeTown("annecy");
    fireEvent.click(screen.getByRole("button", { name: "Rechercher" }));

    await waitFor(() => expect(submitted).toHaveBeenCalledWith(expect.objectContaining({ lieu: "Annecy", lat: "45.9" })));
  });

  it("tells an unknown town from a search that does not answer", async () => {
    stubTowns(() => Response.json({ suggestions: [] }));
    const submitted = renderField();
    typeTown("zzqqx");
    fireEvent.click(screen.getByRole("button", { name: "Rechercher" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Aucune ville trouvée pour « zzqqx »."));

    stubTowns(() => new Response("down", { status: 502 }));
    fireEvent.click(screen.getByRole("button", { name: "Rechercher" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("ne répond pas"));
    expect(submitted).not.toHaveBeenCalled();
  });

  it("keeps the current town on a new search, and drops it once the field is emptied", () => {
    const submitted = renderField({ lat: 45.9, lng: 6.13, radiusKm: 50, label: "Annecy" });
    fireEvent.click(screen.getByRole("button", { name: "Rechercher" }));
    expect(submitted).toHaveBeenLastCalledWith({ q: "ultra", rayon: "50", lieu: "Annecy", lat: "45.9", lng: "6.13" });

    typeTown("");
    fireEvent.click(screen.getByRole("button", { name: "Rechercher" }));
    expect(submitted).toHaveBeenLastCalledWith({ q: "ultra" });
  });
});

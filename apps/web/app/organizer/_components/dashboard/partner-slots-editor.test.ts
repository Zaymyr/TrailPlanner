// @vitest-environment jsdom
import React, { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PartnerSlotsEditor } from "./partner-slots-editor";

const slots = [{ slot: "equipment", label: "Matériel", affiliatePartner: "Decathlon", mode: "affiliate", sponsorId: null, headline: null, impressionCount: 0, clickCount: 0 }];
const props = { editionId: "edition-1", authHeaders: {}, sponsors: [], onToast: vi.fn() };

beforeEach(() => { vi.stubGlobal("React", React); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("PartnerSlotsEditor", () => {
  it("replaces the loading text by the error and loads again on request", async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new TypeError("offline"))
      .mockResolvedValueOnce(new Response("{}", { status: 500 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ slots, partnersOptionAvailable: true })));
    vi.stubGlobal("fetch", fetchMock);
    render(createElement(PartnerSlotsEditor, props));

    expect((await screen.findByRole("alert")).textContent).toBe("Impossible de charger les emplacements partenaires.");
    expect(screen.queryByText(/^Chargement/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    expect(await screen.findByLabelText("Matériel")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

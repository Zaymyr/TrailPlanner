// @vitest-environment jsdom
import React, { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/image", () => ({ default: () => null }));
vi.mock("../../../../components/gpx/GpxRouteMap", () => ({ GpxRouteMap: () => null }));

import { EventInfoEditor, FormatsEditor } from "./event-format-editors";
import { createEmptyEventForm, createEmptyRaceForm } from "./helpers";

beforeEach(() => { vi.stubGlobal("React", React); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const open = (raceDate: string) => {
  const onRaceFormChange = vi.fn();
  render(createElement(FormatsEditor, {
    activeTab: "race-1",
    activeRace: { id: "race-1" },
    raceForm: { ...createEmptyRaceForm(), name: "42K", raceDate },
    newRaceForm: createEmptyRaceForm(),
    onRaceFormChange,
    status: "idle",
    editionStartDate: "2027-06-12",
    eventLocationText: "Annecy",
    eventLocation: null,
  } as unknown as Parameters<typeof FormatsEditor>[0]));
  return onRaceFormChange;
};

describe("format date", () => {
  it("shows the edition date only when it is the stored one", () => {
    open("2027-06-12");
    expect(screen.getByText("· comme l’édition")).toBeTruthy();
    cleanup();

    const onChange = open("");
    expect(screen.queryByText("· comme l’édition")).toBeNull();
    expect(screen.getByLabelText(/Date du format/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Utiliser l’édition" })[0]!);
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ raceDate: "2027-06-12" }));
  });
});

describe("event cover image", () => {
  it("lets the organizer pick a JPEG and hands it to the upload", () => {
    const onUploadImage = vi.fn();
    render(createElement(EventInfoEditor, {
      eventForm: { ...createEmptyEventForm(), thumbnailUrl: "https://cdn.example/cover.webp" },
      onChange: vi.fn(),
      onUploadImage,
      status: "idle",
    }));
    const input = screen.getByLabelText<HTMLInputElement>("Choisir l'image de couverture");
    expect(input.accept.split(",")).toContain("image/jpeg");

    const file = new File(["jpg"], "cover.jpg", { type: "image/jpeg" });
    fireEvent.change(input, { target: { files: [file] } });
    expect(onUploadImage.mock.calls[0]?.[0].target.files[0]).toBe(file);
  });

  it("clears the saved image only after confirmation", () => {
    const onChange = vi.fn();
    render(createElement(EventInfoEditor, {
      eventForm: { ...createEmptyEventForm(), thumbnailUrl: "https://cdn.example/cover.webp" },
      onChange,
      onUploadImage: vi.fn(),
      status: "idle",
    }));
    fireEvent.click(screen.getByRole("button", { name: "Retirer" }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Retirer l’image" }));
    expect(onChange).toHaveBeenCalledWith({ thumbnailUrl: "" });
    expect(screen.getByRole("button", { name: "+ Ajouter une image de couverture" })).toBeTruthy();
  });
});

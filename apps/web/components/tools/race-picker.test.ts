// @vitest-environment jsdom

import { createElement, useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EstimableRace } from "../../lib/race-estimate-search";
import { RacePicker } from "./RacePicker";

const race = (id: string, eventName: string, name: string): EstimableRace => ({
  id, slug: id, name, eventName, date: "2027-05-01", distanceKm: 50, elevationGainM: 2500,
});
const maures = [race("maures-50", "Trail des Maures", "50 km"), race("maures-100", "Trail des Maures", "100 km")];
const templiers = race("templiers", "Les Templiers", "Grand Trail des Templiers");

const onSelect = vi.fn();
const fetchMock = vi.fn();

function TestPicker() {
  const [selected, setSelected] = useState<EstimableRace | null>(null);
  return createElement("div", null,
    createElement(RacePicker, {
      selected,
      disabled: false,
      onSelect: (next: EstimableRace) => {
        onSelect(next);
        setSelected(next);
      },
      onClear: () => setSelected(null),
    }),
    createElement("button", { type: "button" }, "Ailleurs"),
  );
}

const optionNames = () => screen.queryAllByRole("option").map((option) => option.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  window.matchMedia = vi.fn().mockReturnValue({ matches: false });
  Element.prototype.scrollIntoView = vi.fn();
  fetchMock.mockImplementation(async (url: string) => {
    const params = new URL(url, "http://localhost").searchParams;
    const all = [...maures, templiers].filter((item) => item.eventName?.toLowerCase().includes(params.get("q") ?? ""));
    // Two races a page.
    const offset = Number(params.get("offset"));
    return Response.json({ total: all.length, races: all.slice(offset, offset + 2) });
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("RacePicker", () => {
  it("lists the races on focus, the event written once above its formats", async () => {
    render(createElement(TestPicker));
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.focus(screen.getByRole("combobox"));
    await waitFor(() => expect(optionNames()).toHaveLength(2));
    expect(screen.getAllByRole("group")).toHaveLength(1);
    expect(screen.getByText("Trail des Maures")).toBeTruthy();
  });

  it("filters from the first letter and picks with the keyboard", async () => {
    render(createElement(TestPicker));
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await waitFor(() => expect(optionNames()).toHaveLength(2));

    fireEvent.change(input, { target: { value: "t" } });
    fireEvent.change(input, { target: { value: "templ" } });
    // The list of the older text cannot be picked.
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).not.toHaveBeenCalled();
    await waitFor(() => expect(optionNames()).toHaveLength(1));
    // Typing fast asks once.
    expect(fetchMock).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledWith(templiers);
    expect(screen.queryByRole("combobox")).toBeNull();

    // « Changer » opens the whole list again.
    fireEvent.click(screen.getByRole("button", { name: "Changer" }));
    await waitFor(() => expect(optionNames()).toHaveLength(2));
    expect(document.activeElement).toBe(screen.getByRole("combobox"));
  });

  it("loads the next page at the end of the list", async () => {
    render(createElement(TestPicker));
    fireEvent.focus(screen.getByRole("combobox"));
    await waitFor(() => expect(optionNames()).toHaveLength(2));
    fireEvent.scroll(screen.getByRole("listbox"));
    await waitFor(() => expect(optionNames()).toHaveLength(3));
    fireEvent.scroll(screen.getByRole("listbox"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("starts at the top of the list again when the text changes", async () => {
    render(createElement(TestPicker));
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await waitFor(() => expect(optionNames()).toHaveLength(2));
    screen.getByRole("listbox").scrollTop = 500;
    fireEvent.change(input, { target: { value: "trail" } });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByRole("listbox").scrollTop).toBe(0));
    expect(optionNames()).toHaveLength(2);
  });

  it("closes on a press outside and on Escape, not when the keyboard of the phone is hidden", async () => {
    render(createElement(TestPicker));
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await waitFor(() => expect(optionNames()).toHaveLength(2));
    fireEvent.blur(input);
    expect(screen.queryByRole("listbox")).not.toBeNull();
    fireEvent.pointerDown(screen.getByRole("button", { name: "Ailleurs" }));
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.click(input);
    expect(optionNames()).toHaveLength(2);
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("says what to do without an answer or a match", async () => {
    render(createElement(TestPicker));
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    await waitFor(() => expect(optionNames()).toHaveLength(2));
    fireEvent.change(input, { target: { value: "zzz" } });
    expect(await screen.findByText(/Aucune course trouvée/)).toBeTruthy();
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));
    fireEvent.change(input, { target: { value: "maures" } });
    expect(await screen.findByText(/La liste ne répond pas/)).toBeTruthy();
  });
});

// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { waitAndRevealOrganizerField } from "./field-search-reveal";

const flushFrames = async (count: number) => {
  for (let index = 0; index < count; index += 1) await vi.advanceTimersByTimeAsync(20);
};

describe("waitAndRevealOrganizerField", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    // jsdom has no layout: treat every element as visible.
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("waits for the field, focuses it and highlights it for two seconds", async () => {
    document.body.innerHTML = `<div><div id="organizer-onboarding-editor" tabindex="-1"></div><div id="content"></div></div>`;
    const onDone = vi.fn();
    waitAndRevealOrganizerField({ fieldKey: "finish-cutoff", tabId: "ultra", module: "aidStations", anchors: ["barriere-finale"] }, onDone);
    await flushFrames(3);
    expect(onDone).not.toHaveBeenCalled();

    document.getElementById("content")!.innerHTML = `<div data-organizer-field="barriere-finale"><label for="cutoff">Barrière finale</label><input id="cutoff" type="time" /></div>`;
    await flushFrames(2);

    const field = document.querySelector<HTMLElement>("[data-organizer-field='barriere-finale']")!;
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.id).toBe("cutoff");
    expect(field.classList.contains("ring-2")).toBe(true);
    await vi.advanceTimersByTimeAsync(2100);
    expect(field.classList.contains("ring-2")).toBe(false);
  });

  it("opens the aid station before revealing its cutoff", async () => {
    document.body.innerHTML = `<div><div id="organizer-onboarding-editor"></div><button data-organizer-station="st-1">Col du Gui</button><div id="panel"></div></div>`;
    document.querySelector("[data-organizer-station]")!.addEventListener("click", () => {
      document.getElementById("panel")!.innerHTML = `<div data-organizer-field="barriere-horaire"><input id="station-cutoff" /></div>`;
    });
    const onDone = vi.fn();
    waitAndRevealOrganizerField({ fieldKey: "station", tabId: "ultra", module: "aidStations", anchors: ["barriere-horaire"], stationKey: "st-1" }, onDone);
    await flushFrames(6);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.id).toBe("station-cutoff");
  });

  it("falls back to the editor when the field never appears", async () => {
    document.body.innerHTML = `<div><div id="organizer-onboarding-editor" tabindex="-1"></div></div>`;
    const onDone = vi.fn();
    waitAndRevealOrganizerField({ fieldKey: "access-parkings", tabId: "ultra", module: "access", anchors: ["parkings"] }, onDone);
    await vi.advanceTimersByTimeAsync(4200);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.id).toBe("organizer-onboarding-editor");
  });

  it("stops waiting once cancelled", async () => {
    document.body.innerHTML = `<div><div id="organizer-onboarding-editor"></div></div>`;
    const onDone = vi.fn();
    const cancel = waitAndRevealOrganizerField({ fieldKey: "access-parkings", tabId: "ultra", module: "access", anchors: ["parkings"] }, onDone);
    cancel();
    await vi.advanceTimersByTimeAsync(4200);
    expect(onDone).not.toHaveBeenCalled();
  });
});

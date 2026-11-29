import { describe, expect, it } from "vitest";

import { computeSceneProgress } from "./scroll-engine";

describe("computeSceneProgress", () => {
  const viewport = 900;

  it("runs a pinned scene from its top reaching the viewport top to its bottom reaching the viewport bottom", () => {
    const height = 2700;
    expect(computeSceneProgress("pin", 200, height, viewport)).toBe(0);
    expect(computeSceneProgress("pin", 0, height, viewport)).toBe(0);
    expect(computeSceneProgress("pin", -900, height, viewport)).toBeCloseTo(0.5);
    expect(computeSceneProgress("pin", -1800, height, viewport)).toBe(1);
    expect(computeSceneProgress("pin", -2500, height, viewport)).toBe(1);
  });

  it("does not divide by zero when a pinned scene is no taller than the viewport", () => {
    expect(computeSceneProgress("pin", 40, 600, viewport)).toBe(0);
    expect(computeSceneProgress("pin", -40, 600, viewport)).toBe(1);
    expect(computeSceneProgress("pin", 0, viewport, viewport)).toBe(1);
  });

  it("runs a viewed scene from entering the viewport to leaving it", () => {
    const height = 600;
    expect(computeSceneProgress("view", viewport + 50, height, viewport)).toBe(0);
    expect(computeSceneProgress("view", viewport, height, viewport)).toBe(0);
    expect(computeSceneProgress("view", (viewport - height) / 2, height, viewport)).toBeCloseTo(0.5);
    expect(computeSceneProgress("view", -height, height, viewport)).toBe(1);
    expect(computeSceneProgress("view", -height - 300, height, viewport)).toBe(1);
  });
});

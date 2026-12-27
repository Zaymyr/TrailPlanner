import { describe, expect, it } from "vitest";

import { calculateDistanceKm } from "./geo-distance";

describe("calculateDistanceKm", () => {
  it("measures a known straight line", () => {
    // Paris to Lyon, about 392 km as the crow flies.
    expect(calculateDistanceKm(48.8566, 2.3522, 45.764, 4.8357)).toBeCloseTo(391.5, 0);
  });

  it("is zero on the spot and symmetric", () => {
    expect(calculateDistanceKm(45.9, 6.1, 45.9, 6.1)).toBe(0);
    expect(calculateDistanceKm(45.9, 6.1, 44.2, 5.3)).toBeCloseTo(calculateDistanceKm(44.2, 5.3, 45.9, 6.1), 10);
  });
});

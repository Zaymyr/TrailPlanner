import { describe, expect, it } from "vitest";

import { buildCumulativeElevationTotals, createElevationAccumulator, parseGpx } from "./parseGpx";

const buildGpx = (elevations: number[]) => `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg>
${elevations
  .map((ele, index) => `<trkpt lat="47.${String(100000 + index * 10).slice(1)}" lon="-2.128180"><ele>${ele}</ele></trkpt>`)
  .join("\n")}
</trkseg></trk></gpx>`;

describe("GPX elevation totals", () => {
  it("counts climbs made of 1 m integer steps (Openrunner-style exports)", () => {
    // 0 → 10 m in 1 m steps, then back down: a per-point threshold used to report 0 m.
    const elevations = [...Array.from({ length: 11 }, (_, i) => i), ...Array.from({ length: 10 }, (_, i) => 9 - i)];
    const parsed = parseGpx(buildGpx(elevations));

    expect(parsed.stats.gainM).toBe(10);
    expect(parsed.stats.lossM).toBe(10);
  });

  it("ignores jitter smaller than the hysteresis", () => {
    const parsed = parseGpx(buildGpx([100, 101, 100, 101, 100, 101.5, 100]));

    expect(parsed.stats.gainM).toBe(0);
    expect(parsed.stats.lossM).toBe(0);
  });

  it("keeps cumulative profile totals aligned with the stored stats", () => {
    const parsed = parseGpx(buildGpx([10, 11, 12, 13, 12, 11, 15, 20, 19, 18, 17]));
    const totals = buildCumulativeElevationTotals(parsed.points);
    const last = totals[totals.length - 1];

    expect(last.cumulativeGainM).toBe(parsed.stats.gainM);
    expect(last.cumulativeLossM).toBe(parsed.stats.lossM);
    expect(parsed.stats.gainM).toBe(10);
  });

  it("skips missing elevations without resetting the reference", () => {
    const accumulator = createElevationAccumulator();
    [100, null, 101, null, 102, 104].forEach((ele) => accumulator.push(ele));

    expect(accumulator.gainM).toBe(4);
    expect(accumulator.lossM).toBe(0);
  });
});

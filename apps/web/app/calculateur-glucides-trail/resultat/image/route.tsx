import { ImageResponse } from "next/og";

import { estimateCarbs } from "../../../../lib/carb-calculator";
import { parseSharedCarbCalculatorState } from "../../../../lib/carb-calculator-fun";
import { formatCount, formatDurationHours, getGelsPerHour } from "../../../../lib/carb-calculator-plan";

export const runtime = "edge";

const GREEN = "#2d5016";
const LIGHT = "#f3f7ee";

// Social preview for a shared calculator result. Invalid parameters fall back to a generic card.
export function GET(request: Request) {
  const state = parseSharedCarbCalculatorState(new URL(request.url).searchParams);
  const estimate = state ? estimateCarbs({ durationHours: state.duration, digestiveTolerance: state.tolerance }) : null;
  const headline = estimate ? `${estimate.carbsPerHour} g/h` : "Combien de glucides par heure ?";
  const detail = state && estimate
    ? `${estimate.totalCarbs} g sur ${state.distance} km · ${state.elevation.toLocaleString("fr-FR")} m D+ · ${formatDurationHours(state.duration)}`
    : "Le calculateur gratuit pour le trail";
  const gels = estimate ? `soit ${formatCount(getGelsPerHour(estimate.carbsPerHour))} gel(s) de 25 g par heure` : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: LIGHT,
          color: GREEN,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" }}>
          Mon objectif glucides en trail
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: estimate ? 190 : 84, fontWeight: 800, lineHeight: 1 }}>{headline}</div>
          <div style={{ display: "flex", fontSize: 40, marginTop: 24, color: "#1f2a17" }}>{detail}</div>
          {gels ? <div style={{ display: "flex", fontSize: 32, marginTop: 12, color: "#4b5a40" }}>{gels}</div> : null}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 32 }}>
          <div style={{ display: "flex", fontWeight: 800 }}>Pace Yourself</div>
          <div
            style={{
              display: "flex",
              background: GREEN,
              color: "white",
              borderRadius: 999,
              padding: "14px 30px",
              fontWeight: 700,
            }}
          >
            Et toi ? Calcule le tien
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=86400, s-maxage=31536000, immutable" },
    },
  );
}

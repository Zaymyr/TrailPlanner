import type { ReactNode } from "react";

import { Reveal } from "../motion/Reveal";

/**
 * Trail signature on the web landing pages, echoing the mobile app: the 2:1:4 blaze
 * (olive, amber, forest), the ridge line and the contour backdrop. Presentation only.
 */

/** Stacked 2:1:4 blaze: the shared trail mark, used in front of section labels. */
export function Blaze({ className = "" }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex w-[18px] flex-none flex-col gap-[2px] ${className}`}>
      <span className="h-[4px] rounded-[1px] bg-pace-accent-olive" />
      <span className="h-[2px] rounded-[1px] bg-pace-accent-amber" />
      <span className="h-[8px] rounded-[1px] bg-brand" />
    </span>
  );
}

/** Section label led by the blaze, in sentence case. `tone="inverse"` for dark panels. */
export function Kicker({ children, tone = "brand", className = "" }: { children: ReactNode; tone?: "brand" | "inverse"; className?: string }) {
  return (
    <p className={`flex items-center gap-3 text-sm font-semibold ${tone === "inverse" ? "text-pace-accent-olive" : "text-brand"} ${className}`}>
      <Blaze />
      <span>{children}</span>
    </p>
  );
}

const RIDGE_PATH =
  "M0 66 L70 54 L120 60 L205 34 L262 47 L340 20 L402 42 L470 31 L548 56 L640 37 L705 49 L800 14 L872 44 L952 32 L1030 53 L1110 40 L1200 58";

/** Ridge line that draws itself when scrolled into view; separates two chapters of a page. */
export function RidgeDivider({ className = "" }: { className?: string }) {
  return (
    <Reveal variant="draw" className={className}>
      <svg viewBox="0 0 1200 80" preserveAspectRatio="none" aria-hidden="true" focusable="false" className="pm-wipe-x block h-12 w-full sm:h-16">
        <path
          d={RIDGE_PATH}
          fill="none"
          stroke="hsl(var(--brand-border))"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </Reveal>
  );
}

/** Contour lines for hero backdrops. Decorative, sits behind the content. */
export function TopoBackdrop({ className = "", tone = "brand" }: { className?: string; tone?: "brand" | "inverse" }) {
  const stroke = tone === "inverse" ? "rgba(255,255,255,0.09)" : "hsl(var(--brand) / 0.09)";
  return (
    <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false" className={className}>
      <g fill="none" stroke={stroke} strokeWidth={1.4}>
        <path d="M-20 430 C 90 380 170 470 290 420 S 470 300 600 350 S 760 430 830 380" />
        <path d="M-20 380 C 100 330 180 410 300 365 S 470 250 610 300 S 760 370 830 330" />
        <path d="M-20 325 C 110 280 190 350 310 310 S 470 205 620 250 S 765 315 830 280" />
        <path d="M-20 268 C 120 232 200 290 322 256 S 480 165 630 204 S 770 262 830 232" />
        <path d="M-20 210 C 130 184 210 232 334 204 S 492 130 640 160 S 775 210 830 186" />
        <path d="M430 190 C 470 150 560 140 610 172 S 660 250 600 268 S 470 262 440 232 S 410 210 430 190 Z" />
        <path d="M468 200 C 492 174 552 170 584 190 S 612 234 576 244 S 492 240 474 224 S 456 212 468 200 Z" />
        <path d="M110 520 C 160 482 250 486 292 520 S 320 580 250 592 S 130 588 106 560 S 86 538 110 520 Z" />
        <path d="M-20 490 C 80 450 160 520 280 478 S 470 360 596 404 S 756 488 830 438" />
        <path d="M-20 550 C 70 520 150 574 268 540 S 462 430 590 464 S 752 548 830 500" />
      </g>
    </svg>
  );
}

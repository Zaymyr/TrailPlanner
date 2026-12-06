import React, { forwardRef, type CSSProperties } from "react";

import { formatObjective } from "../../../lib/carousels/carousel-format";
import {
  LUNDI_FRAME_SIZE,
  LUNDI_TRACK_LABELS,
  type LundiChapter,
  type LundiChapterId,
  type LundiChapterOf,
  type LundiSnapshot,
} from "../../../lib/lundi-reel/lundi-snapshot";
import {
  clamp01,
  countUpLundiLabel,
  easeOutBack,
  easeOutCubic,
  getLundiCount,
  getLundiFrameState,
  getLundiPostXs,
  getLundiReveal,
  getLundiRevealAt,
  getLundiSettledState,
  LUNDI_TRACK,
  type LundiFrameState,
  type LundiTimeline,
} from "../../../lib/lundi-reel/lundi-timeline";

/**
 * One moment of a « course du lundi » reel, drawn at 540 x 960 (half the video size). Every style
 * is computed from `timeMs`: no CSS transition or animation, so the preview and the frame-by-frame
 * export show the same picture. It is a video, not a deck: the runner never stops on the track,
 * the scenery drifts the whole time, and a chapter pans in over the previous one instead of
 * replacing it. The fonts come from the `--font-bricolage` and `--font-jetbrains` variables set by
 * the caller (next/font), like the carousels.
 */

const SANS = "var(--font-bricolage, 'Bricolage Grotesque'), 'Bricolage Grotesque', system-ui, sans-serif";
const MONO = "var(--font-jetbrains, 'JetBrains Mono'), 'JetBrains Mono', ui-monospace, monospace";

const SAND = "#ECEAE3";
const FOREST = "#2D5016";
const DEEP = "#1F3810";
const CREAM = "#FAF8F2";
const AMBER = "#F0873A";
const OLIVE = "#C8D44E";
const WOOD = "linear-gradient(180deg,#F4E7C8 0%,#E2CFA3 85%)";
const WOOD_INK = "#3B2E17";
const GREEN_PLATE = "linear-gradient(180deg,#4A7A2A 0%,#2D5016 70%)";
const SKY = "linear-gradient(180deg,#CFE3EE 0%,#EAF1F5 80%)";

const BACKGROUNDS: Record<LundiChapterId, string> = {
  hook: SAND, where: SAND, weather: SKY, elevation: SAND, terrain: SAND, time: SAND, finish: FOREST,
};

const WIDTH = LUNDI_FRAME_SIZE.width;
const TRACK_TOP = 620;
const GROUND_Y = 150;
/** How far a chapter travels while it pans in or out. */
const PAN_PX = 280;

const mono = (size: number, weight: 500 | 700 | 800 = 800, extra: CSSProperties = {}): CSSProperties =>
  ({ fontFamily: MONO, fontSize: size, fontWeight: weight, ...extra });

/** A block that comes in from the right, passes its place a little and settles. `raw` is linear 0 → 1. */
const slideIn = (raw: number, distance = 60): CSSProperties => ({
  opacity: clamp01(raw * 2.4),
  transform: `translateX(${(1 - easeOutBack(raw)) * distance}px)`,
});

const arrow = (tip: number): CSSProperties => ({
  clipPath: `polygon(0 0,calc(100% - ${tip}px) 0,100% 50%,calc(100% - ${tip}px) 100%,0 100%)`,
});

/**
 * A wave of the given wavelength, from one wavelength before the frame to at least one after it, so
 * it can slide left by a whole wavelength without showing either end. `endX` is where it stops.
 */
const wave = (y: number, amplitude: number, wavelength: number) => {
  const half = wavelength / 2;
  let x = -wavelength + half;
  let path = `M${-wavelength} ${y} Q${-wavelength + half / 2} ${y - amplitude} ${x} ${y}`;
  while (x < WIDTH + wavelength) {
    x += half;
    path += ` T${x} ${y}`;
  }
  return { path, endX: x };
};

/** Offset of a layer that drifts left at `pxPerSecond` and loops every `wavelength`. */
const drift = (timeMs: number, pxPerSecond: number, wavelength: number) => -(((timeMs / 1_000) * pxPerSecond) % wavelength);

function Blaze() {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 11, borderRadius: 2, overflow: "hidden", flex: "none" }}>
      <i style={{ display: "block", height: 14, background: OLIVE }} />
      <i style={{ display: "block", height: 7, background: AMBER }} />
      <i style={{ display: "block", height: 28, background: FOREST }} />
    </div>
  );
}

function Plate({ children, tone = "wood", height = 54, style }: { children: React.ReactNode; tone?: "wood" | "green"; height?: number; style?: CSSProperties }) {
  const wood = tone === "wood";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, height, padding: "0 46px 0 18px", background: wood ? WOOD : GREEN_PLATE, color: wood ? WOOD_INK : CREAM, ...arrow(24), ...style }}>
      <span style={{ width: 8, height: 8, borderRadius: "50%", background: wood ? "#8A7A5A" : "#E5E2D8", flex: "none" }} />
      {children}
    </div>
  );
}

/** The column of a chapter: it keeps sliding a little to the left for as long as the chapter lasts. */
const column = (state: LundiFrameState, top: number, gap: number): CSSProperties => ({
  position: "absolute", left: 40, right: 40, top, display: "flex", flexDirection: "column", alignItems: "flex-start", gap,
  transform: `translateX(${(0.5 - state.progress) * 16}px)`,
});

/** Font size that keeps a name on a few lines: long event names step down instead of being cut. */
const fitSize = (text: string, steps: Array<[number, number]>, fallback: number) => steps.find(([max]) => text.length <= max)?.[1] ?? fallback;

/** The words of a title, each one arriving a moment after the previous. */
function Words({ text, state, block, style }: { text: string; state: LundiFrameState; block: number; style: CSSProperties }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <span style={{ display: "flex", flexWrap: "wrap", columnGap: "0.26em", rowGap: 0, ...style }}>
      {words.map((word, index) => <span key={`${word}-${index}`} style={{ display: "inline-block", ...slideIn(getLundiReveal(state, block, index * 110), 44) }}>{word}</span>)}
    </span>
  );
}

// ---------------------------------------------------------------------------------------------
// Chapters

function HookChapter({ chapter, state }: { chapter: LundiChapterOf<"hook">; state: LundiFrameState }) {
  const drop = easeOutCubic(state.localMs / 380);
  const names = chapter.ghosts.length ? [...chapter.ghosts, chapter.name] : [chapter.name];
  // Instagram takes the first frame as the cover: the bib is already there and shows the race of
  // the week. The strip then passes the names a few times and stops on the chosen one again.
  const rows = [chapter.name, ...Array.from({ length: 4 }, () => names).flat(), names[0]];
  const finalIndex = rows.length - 2;
  const rowHeight = 30;
  const roll = easeOutCubic((state.localMs - 350) / 1_550);
  const position = finalIndex * roll;
  const settled = clamp01((state.localMs - 1_900) / 220);
  const opening = 1 - clamp01((state.localMs - 250) / 200);
  // Each name at the size that fits the window: a long neighbour never spills out of it.
  const sizeOf = (name: string) => fitSize(name, [[14, 26], [18, 22], [24, 18]], 16);
  // The bib hangs from its pins: it never quite stops swaying.
  const sway = -3 + 0.8 * Math.sin(state.timeMs / 620);
  const float = 2.5 * Math.sin(state.timeMs / 830);
  return (
    <>
      <div style={{ position: "absolute", left: 40, right: 40, top: 160, display: "flex", gap: 14, alignItems: "flex-start" }}>
        <Blaze />
        <h1 style={{ margin: 0, fontSize: 58, lineHeight: 0.98, fontWeight: 800, letterSpacing: "-.02em", color: DEEP }}>La course<br />du lundi.</h1>
      </div>
      <div style={{ position: "absolute", left: 50, top: 322, width: 440, height: 272, display: "flex", flexDirection: "column", background: CREAM, border: "2px solid #D9D6CC", borderRadius: 10, overflow: "hidden", boxShadow: "0 10px 0 rgba(110,90,60,.2)", transform: `translateY(${(1 - drop) * -14 + float}px) rotate(${sway}deg)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 44, background: FOREST, color: CREAM }}>
          <span style={mono(16, 800, { letterSpacing: ".12em" })}>DOSSARD DE LA SEMAINE</span>
        </div>
        {/* The name window ends above the bottom pins and stays inside them: a pin over its corner read as part of it. */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-start", gap: 8, padding: "12px 40px 0" }}>
          <span style={mono(80, 800, { lineHeight: 1, color: DEEP })}>{String(chapter.weekNumber).padStart(2, "0")}</span>
          <div style={{ position: "relative", height: 82, border: `2px solid ${DEEP}`, borderRadius: 8, background: "#F4F2EC", overflow: "hidden" }}>
            <div style={{ position: "absolute", left: 0, right: 0, top: 41 - rowHeight / 2, transform: `translateY(${-position * rowHeight}px)` }}>
              {rows.map((name, index) => {
                // In focus: the chosen name once the strip has settled, and the same name on the opening frame.
                const chosen = index === finalIndex || index === 0;
                const focus = index === finalIndex ? settled : index === 0 ? opening : 0;
                return (
                  <div key={index} style={{ height: rowHeight, display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap", ...mono(sizeOf(name), 800, { letterSpacing: ".02em", color: chosen ? DEEP : "#5C6450", opacity: chosen ? 0.55 + 0.45 * focus : 0.55 - 0.3 * settled, transform: `scale(${1 + 0.16 * focus})` }) }}>
                    {name}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        {[{ left: 14, top: 14 }, { right: 14, top: 14 }, { left: 14, bottom: 14 }, { right: 14, bottom: 14 }].map((corner, index) => (
          <span key={index} style={{ position: "absolute", ...corner, width: 14, height: 14, borderRadius: "50%", background: SAND, border: "2px solid #8A917E" }} />
        ))}
      </div>
    </>
  );
}

function WhereChapter({ chapter, state }: { chapter: LundiChapterOf<"where">; state: LundiFrameState }) {
  return (
    <div style={column(state, 240, 24)}>
      <Words text={chapter.name} state={state} block={0} style={{ fontSize: fitSize(chapter.name, [[14, 60], [22, 46], [34, 38]], 32), lineHeight: 1, fontWeight: 800, letterSpacing: "-.02em", color: DEEP }} />
      <span style={{ display: "flex", alignItems: "baseline", gap: 14, ...mono(84, 800, { lineHeight: 1, color: FOREST, whiteSpace: "nowrap" }), ...slideIn(getLundiReveal(state, 1)) }}>
        {countUpLundiLabel(chapter.distance, getLundiCount(state, 1))}<span style={{ fontSize: 26, fontWeight: 700, letterSpacing: ".14em" }}>KM</span>
      </span>
      <Plate style={slideIn(getLundiReveal(state, 2), 90)}>
        <span style={mono(fitSize(chapter.plate, [[24, 20], [32, 17]], 14), 800, { letterSpacing: ".06em", whiteSpace: "nowrap" })}>{chapter.plate}</span>
      </Plate>
    </div>
  );
}

function WeatherChapter({ chapter, state }: { chapter: LundiChapterOf<"weather">; state: LundiFrameState }) {
  const first = getLundiReveal(state, 0);
  // The sun climbs for as long as the chapter lasts, and a cloud crosses the sky.
  const sunTop = 262 - 34 * state.progress;
  const halo = 160 + 14 * Math.sin(state.timeMs / 520);
  const cloudX = WIDTH - ((state.timeMs / 1_000) * 46) % (WIDTH + 220);
  return (
    <>
      <span style={{ position: "absolute", left: 426 - halo / 2, top: sunTop + 48 - halo / 2, width: halo, height: halo, borderRadius: "50%", background: "rgba(250,248,242,.45)", opacity: first }} />
      <span style={{ position: "absolute", left: 378, top: sunTop, width: 96, height: 96, borderRadius: "50%", background: CREAM, opacity: first, transform: `scale(${0.6 + 0.4 * easeOutBack(first)})` }} />
      <div style={{ position: "absolute", left: cloudX, top: 470, opacity: 0.7 * first }}>
        <span style={{ position: "absolute", left: 0, top: 18, width: 150, height: 34, borderRadius: 17, background: CREAM }} />
        <span style={{ position: "absolute", left: 28, top: 0, width: 70, height: 44, borderRadius: 22, background: CREAM }} />
      </div>
      <div style={column(state, 236, 20)}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, ...slideIn(first) }}>
          <span style={mono(120, 800, { lineHeight: 1, color: DEEP, whiteSpace: "nowrap", letterSpacing: "-.06em" })}>{countUpLundiLabel(chapter.temperature, getLundiCount(state, 0))}</span>
          <span style={mono(16, 800, { letterSpacing: ".1em", color: "#3F4632" })}>{chapter.caption}</span>
        </div>
        <Plate tone="green" style={slideIn(getLundiReveal(state, 1), 90)}>
          <span style={{ fontSize: fitSize(chapter.verdict, [[16, 28], [22, 23]], 19), fontWeight: 800, whiteSpace: "nowrap" }}>{chapter.verdict}</span>
        </Plate>
      </div>
      <div style={mono(12, 700, { position: "absolute", left: 40, top: 600, color: "#3F4632", opacity: clamp01(first * 2) })}>{chapter.attribution}</div>
    </>
  );
}

const GAUGE_COLORS = ["#B5CC9A", "#8FB06E", "#4A7A2A", DEEP];

function ElevationChapter({ chapter, state }: { chapter: LundiChapterOf<"elevation">; state: LundiFrameState }) {
  const second = getLundiReveal(state, 1);
  // The marker runs along the gauge and stops in its level; each level lights up as it is reached.
  const travel = getLundiCount(state, 1);
  const marker = ((chapter.level + 0.5) / GAUGE_COLORS.length) * travel;
  return (
    <div style={column(state, 236, 28)}>
      <span style={{ display: "flex", alignItems: "baseline", gap: 14, ...mono(92, 800, { lineHeight: 1, color: DEEP, whiteSpace: "nowrap" }), ...slideIn(getLundiReveal(state, 0)) }}>
        {countUpLundiLabel(chapter.gain, getLundiCount(state, 0))}<span style={{ fontSize: 26, fontWeight: 700, letterSpacing: ".14em", color: FOREST }}>M D+</span>
      </span>
      <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: 14, ...slideIn(second, 40) }}>
        <div style={{ position: "relative" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 8 }}>
            {GAUGE_COLORS.map((color, index) => (
              <i key={color} style={{ display: "block", height: 18, borderRadius: 9, background: color, opacity: marker >= index / GAUGE_COLORS.length ? 1 : 0.3 }} />
            ))}
          </div>
          <span style={{ position: "absolute", left: `${marker * 100}%`, top: -7, width: 32, height: 32, marginLeft: -16, borderRadius: "50%", background: AMBER, border: `4px solid ${CREAM}`, boxSizing: "border-box" }} />
        </div>
        <span style={{ ...mono(fitSize(chapter.support, [[24, 20], [30, 17]], 15), 800, { letterSpacing: ".08em", color: DEEP }), opacity: clamp01((travel - 0.6) / 0.4) }}>{chapter.support}</span>
      </div>
    </div>
  );
}

const DIFFICULTY_COLORS = ["#B5CC9A", "#8FB06E", "#4A7A2A", DEEP];
/** When each detail of the terrain chapter comes in, as a share of the chapter. */
const DETAIL_SHARES = [0.4, 0.55, 0.7];

function TerrainChapter({ chapter, state }: { chapter: LundiChapterOf<"terrain">; state: LundiFrameState }) {
  const difficulty = chapter.difficulty;
  // The chapter is the longest: the title first, then how hard it is, then the details one by one.
  const scale = getLundiRevealAt(state, 0.2);
  const travel = easeOutCubic((state.localMs - 0.2 * (state.segment.endMs - state.segment.startMs)) / 900);
  const marker = difficulty ? ((difficulty.level + 0.5) / DIFFICULTY_COLORS.length) * travel : 0;
  return (
    <div style={column(state, 232, 20)}>
      <Words text={chapter.hero} state={state} block={0} style={{ fontSize: fitSize(chapter.hero, [[10, 64], [18, 52], [24, 44]], 38), lineHeight: 1, fontWeight: 800, letterSpacing: "-.02em", color: DEEP }} />
      {difficulty ? (
        <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: 12, ...slideIn(scale, 40) }}>
          <div style={{ position: "relative" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 8 }}>
              {DIFFICULTY_COLORS.map((color, index) => (
                <i key={color} style={{ display: "block", height: 18, borderRadius: 9, background: color, opacity: marker >= index / DIFFICULTY_COLORS.length ? 1 : 0.3 }} />
              ))}
            </div>
            <span style={{ position: "absolute", left: `${marker * 100}%`, top: -7, width: 32, height: 32, marginLeft: -16, borderRadius: "50%", background: AMBER, border: `4px solid ${CREAM}`, boxSizing: "border-box" }} />
          </div>
          <span style={{ ...mono(fitSize(difficulty.label, [[26, 19], [34, 16]], 14), 800, { letterSpacing: ".06em", color: DEEP, whiteSpace: "nowrap" }), opacity: clamp01((travel - 0.6) / 0.4) }}>{difficulty.label}</span>
        </div>
      ) : null}
      {chapter.details.length ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10 }}>
          {chapter.details.map((detail, index) => (
            <Plate key={detail} height={42} style={slideIn(getLundiRevealAt(state, DETAIL_SHARES[index] ?? 0.7), 90)}>
              <span style={mono(fitSize(detail, [[20, 18], [24, 16]], 14), 800, { letterSpacing: ".05em", whiteSpace: "nowrap" })}>{detail}</span>
            </Plate>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** « 8 h », « 4 h 30 » → hours; null when the label is not a duration. */
const parseHours = (label: string) => {
  const match = /(\d+)\s*h(?:\s*(\d{2}))?/i.exec(label);
  return match ? Number(match[1]) + (match[2] ? Number(match[2]) / 60 : 0) : null;
};

const GAUGE = { left: 52, top: 250, width: 34, height: 250 };
/** The marker swings between the two ends for this long before it rests on the middle value. */
const SWING_MS = 2_600;

function TimeChapter({ chapter, state }: { chapter: LundiChapterOf<"time">; state: LundiFrameState }) {
  const first = getLundiReveal(state, 0);
  const fast = parseHours(chapter.fast);
  const slow = parseHours(chapter.slow);
  const middle = parseHours(chapter.hero);
  const ranged = fast !== null && slow !== null && middle !== null && slow > fast;
  const rest = ranged ? clamp01((middle - fast) / (slow - fast)) : 0.5;
  // A swing between the fastest and the slowest time that dies out, then the marker rests for good.
  const swingMs = state.localMs - 450;
  const swinging = swingMs >= 0 && swingMs < SWING_MS;
  const position = swingMs < 0 ? 0 : swinging ? clamp01(rest + 0.62 * Math.exp(-swingMs / 780) * Math.cos(swingMs / 150)) : rest;
  const shown = ranged && swinging
    ? formatObjective(slow - fast >= 3 ? Math.round(fast + (slow - fast) * position) : Math.round((fast + (slow - fast) * position) * 2) / 2)
    : chapter.hero;
  const markerY = GAUGE.top + 19 + (GAUGE.height - 38) * position;
  const settled = clamp01((swingMs - SWING_MS) / 260);
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translateX(${(0.5 - state.progress) * 16}px)` }}>
      <div style={{ position: "absolute", left: GAUGE.left, top: GAUGE.top, width: GAUGE.width, height: GAUGE.height, borderRadius: GAUGE.width / 2, background: "linear-gradient(180deg,#B5CC9A 0%,#4A7A2A 55%,#1F3810 100%)", opacity: clamp01(first * 2), transform: `scaleY(${easeOutCubic(first)})`, transformOrigin: "top" }} />
      <span style={{ ...mono(18, 800, { position: "absolute", left: GAUGE.left + GAUGE.width + 12, top: GAUGE.top - 2, letterSpacing: ".08em", color: "#3F4632", whiteSpace: "nowrap" }), opacity: first }}>{chapter.fast.toLocaleUpperCase("fr-FR")}</span>
      <span style={{ ...mono(18, 800, { position: "absolute", left: GAUGE.left + GAUGE.width + 12, top: GAUGE.top + GAUGE.height - 22, letterSpacing: ".08em", color: "#3F4632", whiteSpace: "nowrap" }), opacity: first }}>{chapter.slow.toLocaleUpperCase("fr-FR")}</span>
      <span style={{ position: "absolute", left: GAUGE.left + GAUGE.width / 2 - 23, top: markerY - 23, width: 46, height: 46, borderRadius: "50%", background: AMBER, border: `5px solid ${CREAM}`, boxSizing: "border-box", opacity: clamp01(first * 2) }} />
      {/* The plate rides with the marker, and its figure runs with it until both come to rest. */}
      <div style={{ position: "absolute", left: 150, top: markerY - 54, display: "flex", alignItems: "center", height: 108, padding: "0 30px 0 54px", background: WOOD, color: WOOD_INK, clipPath: "polygon(34px 0,100% 0,100% 100%,34px 100%,0 50%)", opacity: clamp01(first * 2), transform: `scale(${1 + 0.05 * settled})`, transformOrigin: "left center" }}>
        <span style={{ fontSize: 84, lineHeight: 1, fontWeight: 800, whiteSpace: "nowrap" }}>{shown}</span>
      </div>
      <span style={{ ...mono(fitSize(chapter.support, [[30, 18], [38, 16]], 14), 800, { position: "absolute", left: 40, top: 524, letterSpacing: ".05em", color: DEEP, whiteSpace: "nowrap" }), ...slideIn(settled) }}>{chapter.support}</span>
    </div>
  );
}

function FinishChapter({ state }: { state: LundiFrameState }) {
  const first = getLundiReveal(state, 0);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- captured by html-to-image, which needs a plain image */}
      <img src="/branding/pace-yourself-logo-mark-white-transparent.png" alt="Pace Yourself" width={76} height={76} style={{ position: "absolute", left: 40, top: 164, width: 76, height: 76, display: "block", opacity: clamp01(first * 2), transform: `scale(${0.5 + 0.5 * easeOutBack(first)}) rotate(${(1 - easeOutCubic(first)) * -40}deg)` }} />
      <div style={column(state, 284, 24)}>
        <Words text="Ton plan est prêt." state={state} block={0} style={{ fontSize: 60, lineHeight: 1, fontWeight: 800, letterSpacing: "-.02em", color: CREAM, maxWidth: 330 }} />
        <span style={{ fontSize: 27, fontWeight: 700, color: "#D5E2C4", ...slideIn(getLundiReveal(state, 1)) }}>Dans l’appli Pace Yourself</span>
        <Plate style={slideIn(getLundiReveal(state, 2), 90)}>
          <span style={mono(22, 800, { letterSpacing: ".04em", whiteSpace: "nowrap" })}>pace-yourself.com</span>
        </Plate>
      </div>
    </>
  );
}

const renderChapter = (chapter: LundiChapter, state: LundiFrameState) => {
  switch (chapter.id) {
    case "hook": return <HookChapter chapter={chapter} state={state} />;
    case "where": return <WhereChapter chapter={chapter} state={state} />;
    case "weather": return <WeatherChapter chapter={chapter} state={state} />;
    case "elevation": return <ElevationChapter chapter={chapter} state={state} />;
    case "terrain": return <TerrainChapter chapter={chapter} state={state} />;
    case "time": return <TimeChapter chapter={chapter} state={state} />;
    case "finish": return <FinishChapter state={state} />;
  }
};

// ---------------------------------------------------------------------------------------------
// Scenery and track

const CONTOURS = [
  { y: 556, amplitude: 14, wavelength: 300, speed: 22 },
  { y: 578, amplitude: 10, wavelength: 220, speed: 34 },
  { y: 598, amplitude: 16, wavelength: 360, speed: 16 },
];

/** Topographic lines that never stop drifting behind the chapters: the same motion from the first frame to the last. */
function Contours({ state, dark }: { state: LundiFrameState; dark: number }) {
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${WIDTH} 960`} style={{ position: "absolute", left: 0, top: 0, width: WIDTH, height: 960 }}>
      {CONTOURS.map((line) => (
        <path key={line.y} d={wave(line.y, line.amplitude, line.wavelength).path} fill="none" stroke={dark > 0.5 ? CREAM : FOREST} strokeWidth="2" opacity={0.11} transform={`translate(${drift(state.timeMs, line.speed, line.wavelength)} 0)`} />
      ))}
    </svg>
  );
}

/** The strip of sky above the ground: hidden where the chapter already paints a sky or the night. */
const stripSky = (id: LundiChapterId) => (id === "weather" || id === "finish" ? 0 : 1);

const HILLS = [
  { y: 116, amplitude: 34, wavelength: 380, speed: 10, light: "#8FB06E", night: "#3F6B1F", opacity: 0.5 },
  { y: 134, amplitude: 20, wavelength: 230, speed: 26, light: "#7BA259", night: "#356018", opacity: 0.6 },
];

function Track({ snapshot, state }: { snapshot: LundiSnapshot; state: LundiFrameState }) {
  const posts = getLundiPostXs(snapshot.chapters.length);
  const finishing = state.segment.id === "finish";
  // The track turns to its night colours as the end card pans in.
  const dark = finishing ? state.transition : 0;
  const post = dark > 0.5 ? "#D5E2C4" : WOOD_INK;
  const active = state.activePost >= 0 ? snapshot.chapters[state.activePost + 1] : null;
  const activeLabel = active && active.id !== "hook" && active.id !== "finish" ? LUNDI_TRACK_LABELS[active.id] : null;
  const activeX = state.activePost >= 0 ? posts[state.activePost] : 0;
  const edgeLabel = state.edge === "start" ? "DÉPART" : state.edge === "finish" ? "ARRIVÉE" : null;
  const previousSky = stripSky(state.previous?.id ?? state.segment.id);
  const pulse = 14 + 3 * Math.sin(state.timeMs / 240);
  const flagTip = 109 + 2.5 * Math.sin(state.timeMs / 280);
  const arrived = finishing && state.runnerX >= LUNDI_TRACK.finishX - 1;
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: TRACK_TOP, width: WIDTH, height: GROUND_Y, background: `linear-gradient(180deg,${SAND},#CFE3EE)`, opacity: previousSky + (stripSky(state.segment.id) - previousSky) * state.transition }} />
      <svg aria-hidden="true" viewBox="0 0 540 340" style={{ position: "absolute", left: 0, top: TRACK_TOP, width: WIDTH, height: 340 }}>
        {/* Two rows of hills at their own speed: the landscape slides by while the runner goes on. */}
        {HILLS.map((hill) => {
          const ridge = wave(hill.y, hill.amplitude, hill.wavelength);
          return <path key={hill.y} d={`${ridge.path} L${ridge.endX} ${GROUND_Y} L${-hill.wavelength} ${GROUND_Y} Z`} fill={dark > 0.5 ? hill.night : hill.light} opacity={hill.opacity + 0.25 * dark} transform={`translate(${drift(state.timeMs, hill.speed, hill.wavelength)} 0)`} />;
        })}
        <rect x="0" y={GROUND_Y} width="540" height="190" fill={DEEP} />
        <path d={`M${LUNDI_TRACK.startX} ${GROUND_Y} L${LUNDI_TRACK.finishX} ${GROUND_Y}`} fill="none" stroke={AMBER} strokeWidth="4" strokeLinecap="round" strokeDasharray="1 9" />
        {state.runnerX > LUNDI_TRACK.startX ? <path d={`M${LUNDI_TRACK.startX} ${GROUND_Y} L${state.runnerX} ${GROUND_Y}`} fill="none" stroke={AMBER} strokeWidth="4" strokeLinecap="round" /> : null}
        {posts.map((x, index) => {
          const isActive = index === state.activePost;
          const passed = index < state.passedPosts && !isActive;
          const top = isActive ? 126 - 22 * state.postLabel : 126;
          return (
            <g key={x}>
              <path d={`M${x} ${GROUND_Y} L${x} ${top}`} fill="none" stroke={post} strokeWidth="4" strokeLinecap="round" />
              {isActive && state.postLabel > 0.05 ? null : <rect x={x - 9} y="114" width="18" height="12" rx="2" fill={passed ? (dark > 0.5 ? OLIVE : FOREST) : "#E2CFA3"} stroke={passed ? "none" : "#8A7A5A"} strokeWidth="2" />}
            </g>
          );
        })}
        <path d={`M${LUNDI_TRACK.startX} ${GROUND_Y} L${LUNDI_TRACK.startX} 104`} fill="none" stroke={post} strokeWidth="4" strokeLinecap="round" />
        <path d={`M${LUNDI_TRACK.startX + 2} 104 L${LUNDI_TRACK.startX + 22} 111 L${LUNDI_TRACK.startX + 2} 118 Z`} fill={dark > 0.5 ? OLIVE : FOREST} stroke={post} strokeWidth="2" strokeLinejoin="round" />
        <path d={`M${LUNDI_TRACK.finishX} ${GROUND_Y} L${LUNDI_TRACK.finishX} 100`} fill="none" stroke={post} strokeWidth="4" strokeLinecap="round" />
        <path d={`M${LUNDI_TRACK.finishX + 2} 100 L${LUNDI_TRACK.finishX + 28} ${flagTip} L${LUNDI_TRACK.finishX + 2} 118 Z`} fill={arrived ? AMBER : CREAM} stroke={post} strokeWidth="2" strokeLinejoin="round" />
        <circle cx={state.runnerX} cy={GROUND_Y} r={pulse} fill={AMBER} opacity={0.28} />
        <circle cx={state.runnerX} cy={GROUND_Y} r="9" fill={AMBER} stroke={CREAM} strokeWidth="3" />
      </svg>
      {edgeLabel ? (
        <div style={{ position: "absolute", ...(state.edge === "start" ? { left: 12 } : { right: 12 }), top: TRACK_TOP + 62, height: 32, display: "flex", alignItems: "center", padding: "0 14px", borderRadius: 6, background: WOOD, color: WOOD_INK, whiteSpace: "nowrap", opacity: state.postLabel, ...mono(16, 800, { letterSpacing: ".1em" }) }}>
          {edgeLabel}
        </div>
      ) : null}
      {activeLabel ? (
        <div style={{ position: "absolute", left: Math.min(460, Math.max(80, activeX)), top: TRACK_TOP + 70, height: 32, display: "flex", alignItems: "center", padding: "0 14px", borderRadius: 6, background: WOOD, color: WOOD_INK, whiteSpace: "nowrap", opacity: state.postLabel, transform: `translateX(-50%) translateY(${(1 - state.postLabel) * 8}px)`, ...mono(16, 800, { letterSpacing: ".1em" }) }}>
          {activeLabel}
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// Frame

type LundiReelFrameProps = {
  snapshot: LundiSnapshot;
  timeline: LundiTimeline;
  timeMs: number;
  /** next/font variable classes (`--font-bricolage`, `--font-jetbrains`). */
  fontClassName?: string;
  /** Burned-in subtitles; the preview can hide them while the text is edited. */
  subtitles?: boolean;
};

const isMiddle = (id: LundiChapterId | undefined) => id !== undefined && id !== "hook" && id !== "finish";

export const LundiReelFrame = forwardRef<HTMLDivElement, LundiReelFrameProps>(function LundiReelFrame(
  { snapshot, timeline, timeMs, fontClassName, subtitles = true },
  ref,
) {
  const state = getLundiFrameState(timeline, timeMs);
  const { chapter } = state.segment;
  const previous = state.previous;
  const panning = previous !== null && state.transition < 1;
  const dark = chapter.id === "finish" ? state.transition : 0;
  // The header (blaze, race name) stays put across the middle chapters; it comes in after the hook
  // and leaves with the end card. The race name is not repeated while it is the title (« where »).
  const header = isMiddle(chapter.id) ? (isMiddle(previous?.id) ? 1 : state.transition) : isMiddle(previous?.id) ? 1 - state.transition : 0;
  const label = chapter.id === "where" ? (isMiddle(previous?.id) ? 1 - state.transition : 0) : previous?.id === "where" ? state.transition : 1;
  return (
    <div ref={ref} className={fontClassName} style={{ position: "relative", width: WIDTH, height: LUNDI_FRAME_SIZE.height, overflow: "hidden", boxSizing: "border-box", background: BACKGROUNDS[previous?.id ?? chapter.id], color: dark > 0.5 ? CREAM : "#1F2410", fontFamily: SANS, WebkitFontSmoothing: "antialiased" }}>
      <div style={{ position: "absolute", inset: 0, background: BACKGROUNDS[chapter.id], opacity: state.transition }} />
      <Contours state={state} dark={dark} />
      {header > 0 ? (
        <div style={{ position: "absolute", left: 40, right: 40, top: 164, display: "flex", gap: 12, alignItems: "center", opacity: header }}>
          <Blaze />
          <div style={mono(16, 800, { letterSpacing: ".12em", color: chapter.id === "weather" ? DEEP : FOREST, opacity: label })}>{snapshot.raceLabel}</div>
        </div>
      ) : null}
      {/* The previous chapter leaves to the left while this one arrives from the right: one move, not a cut. */}
      {panning ? (
        <div style={{ position: "absolute", inset: 0, opacity: 1 - clamp01(state.transition * 1.5), transform: `translateX(${-state.transition * PAN_PX}px)` }}>
          {renderChapter(previous.chapter, getLundiSettledState(timeline, previous))}
        </div>
      ) : null}
      <div style={{ position: "absolute", inset: 0, opacity: clamp01(state.transition * 1.5 - 0.25), transform: `translateX(${(1 - state.transition) * PAN_PX}px)` }}>{renderChapter(chapter, state)}</div>
      <Track snapshot={snapshot} state={state} />
      {subtitles && state.subtitle ? (
        <div style={{ position: "absolute", left: 70, right: 70, top: 806, textAlign: "center", fontSize: 23, fontWeight: 800, lineHeight: 1.25, color: CREAM }}>{state.subtitle}</div>
      ) : null}
      {/* Every face and weight the reel uses, present from the first frame: the export embeds the fonts once. */}
      <div aria-hidden="true" style={{ position: "absolute", left: 0, top: 0, opacity: 0, pointerEvents: "none" }}>
        <span style={{ fontFamily: SANS, fontWeight: 700 }}>a</span>
        <span style={{ fontFamily: SANS, fontWeight: 800 }}>a</span>
        <span style={mono(12, 700)}>a</span>
        <span style={mono(12, 800)}>a</span>
      </div>
    </div>
  );
});

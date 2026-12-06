import React, { forwardRef, type CSSProperties } from "react";

import {
  LUNDI_ELEVATION_LEVELS,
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
  easeOutCubic,
  getLundiCount,
  getLundiFrameState,
  getLundiPostXs,
  getLundiReveal,
  LUNDI_TRACK,
  type LundiFrameState,
  type LundiTimeline,
} from "../../../lib/lundi-reel/lundi-timeline";

/**
 * One moment of a « course du lundi » reel, drawn at 540 x 960 (half the video size). Every style
 * is computed from `timeMs`: no CSS transition or animation, so the preview and the frame-by-frame
 * export show the same picture. The fonts come from the `--font-bricolage` and `--font-jetbrains`
 * variables set by the caller (next/font), like the carousels.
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

const TRACK_TOP = 620;
const GROUND_Y = 150;

const mono = (size: number, weight: 500 | 700 | 800 = 800, extra: CSSProperties = {}): CSSProperties =>
  ({ fontFamily: MONO, fontSize: size, fontWeight: weight, ...extra });

const reveal = (progress: number): CSSProperties => ({ opacity: progress, transform: `translateY(${(1 - progress) * 14}px)` });

const arrow = (tip: number): CSSProperties => ({
  clipPath: `polygon(0 0,calc(100% - ${tip}px) 0,100% 50%,calc(100% - ${tip}px) 100%,0 100%)`,
});

function Blaze({ dark = false }: { dark?: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", width: 11, borderRadius: 2, overflow: "hidden", flex: "none" }}>
      <i style={{ display: "block", height: 14, background: OLIVE }} />
      <i style={{ display: "block", height: 7, background: AMBER }} />
      <i style={{ display: "block", height: 28, background: dark ? CREAM : FOREST }} />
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

const column = (top: number, gap: number): CSSProperties => ({
  position: "absolute", left: 40, right: 40, top, display: "flex", flexDirection: "column", alignItems: "flex-start", gap,
});

/** Font size that keeps a name on a few lines: long event names step down instead of being cut. */
const fitSize = (text: string, steps: Array<[number, number]>, fallback: number) => steps.find(([max]) => text.length <= max)?.[1] ?? fallback;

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
  return (
    <>
      <div style={{ position: "absolute", left: 40, right: 40, top: 160, display: "flex", gap: 14, alignItems: "flex-start" }}>
        <Blaze />
        <h1 style={{ margin: 0, fontSize: 58, lineHeight: 0.98, fontWeight: 800, letterSpacing: "-.02em", color: DEEP }}>La course<br />du lundi.</h1>
      </div>
      <div style={{ position: "absolute", left: 50, top: 330, width: 440, height: 244, display: "flex", flexDirection: "column", background: CREAM, border: "2px solid #D9D6CC", borderRadius: 10, overflow: "hidden", boxShadow: "0 10px 0 rgba(110,90,60,.2)", transform: `translateY(${(1 - drop) * -14}px) rotate(-3deg)` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 44, background: FOREST, color: CREAM }}>
          <span style={mono(16, 800, { letterSpacing: ".12em" })}>DOSSARD DE LA SEMAINE</span>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 8, padding: "0 20px" }}>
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
        {[{ left: 14, top: 14 }, { right: 14, top: 14 }, { left: 14, bottom: 14 }, { right: 14, bottom: 14 }].map((position2, index) => (
          <span key={index} style={{ position: "absolute", ...position2, width: 14, height: 14, borderRadius: "50%", background: SAND, border: "2px solid #8A917E" }} />
        ))}
      </div>
    </>
  );
}

function WhereChapter({ chapter, state }: { chapter: LundiChapterOf<"where">; state: LundiFrameState }) {
  return (
    <div style={column(240, 24)}>
      <h1 style={{ margin: 0, fontSize: fitSize(chapter.name, [[14, 60], [22, 46], [34, 38]], 32), lineHeight: 1, fontWeight: 800, letterSpacing: "-.02em", color: DEEP, ...reveal(getLundiReveal(state, 0)) }}>{chapter.name}</h1>
      <span style={{ display: "flex", alignItems: "baseline", gap: 14, ...mono(84, 800, { lineHeight: 1, color: FOREST, whiteSpace: "nowrap" }), ...reveal(getLundiReveal(state, 1)) }}>
        {countUpLundiLabel(chapter.distance, getLundiCount(state, 1))}<span style={{ fontSize: 26, fontWeight: 700, letterSpacing: ".14em" }}>KM</span>
      </span>
      <Plate style={reveal(getLundiReveal(state, 2))}>
        <span style={mono(fitSize(chapter.plate, [[24, 20], [32, 17]], 14), 800, { letterSpacing: ".06em", whiteSpace: "nowrap" })}>{chapter.plate}</span>
      </Plate>
    </div>
  );
}

function WeatherChapter({ chapter, state }: { chapter: LundiChapterOf<"weather">; state: LundiFrameState }) {
  const first = getLundiReveal(state, 0);
  return (
    <>
      <span style={{ position: "absolute", left: 346, top: 216, width: 160, height: 160, borderRadius: "50%", background: "rgba(250,248,242,.45)", opacity: first }} />
      <span style={{ position: "absolute", left: 378, top: 248, width: 96, height: 96, borderRadius: "50%", background: CREAM, opacity: first }} />
      <div style={column(236, 20)}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8, ...reveal(first) }}>
          <span style={mono(120, 800, { lineHeight: 1, color: DEEP, whiteSpace: "nowrap" })}>{countUpLundiLabel(chapter.temperature, getLundiCount(state, 0))}</span>
          <span style={mono(16, 800, { letterSpacing: ".1em", color: "#3F4632" })}>{chapter.caption}</span>
        </div>
        <Plate tone="green" style={reveal(getLundiReveal(state, 1))}>
          <span style={{ fontSize: fitSize(chapter.verdict, [[16, 28], [22, 23]], 19), fontWeight: 800, whiteSpace: "nowrap" }}>{chapter.verdict}</span>
        </Plate>
      </div>
      <div style={mono(12, 700, { position: "absolute", left: 40, top: 600, color: "#3F4632", opacity: first })}>{chapter.attribution}</div>
    </>
  );
}

const GAUGE_COLORS = ["#B5CC9A", "#8FB06E", "#4A7A2A", DEEP];

function ElevationChapter({ chapter, state }: { chapter: LundiChapterOf<"elevation">; state: LundiFrameState }) {
  const second = getLundiReveal(state, 1);
  return (
    <div style={column(236, 28)}>
      <span style={{ display: "flex", alignItems: "baseline", gap: 14, ...mono(92, 800, { lineHeight: 1, color: DEEP, whiteSpace: "nowrap" }), ...reveal(getLundiReveal(state, 0)) }}>
        {countUpLundiLabel(chapter.gain, getLundiCount(state, 0))}<span style={{ fontSize: 26, fontWeight: 700, letterSpacing: ".14em", color: FOREST }}>M D+</span>
      </span>
      <div style={{ alignSelf: "stretch", display: "flex", flexDirection: "column", gap: 12, ...reveal(second) }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: 8 }}>
          {GAUGE_COLORS.map((color, index) => (
            <i key={color} style={{ display: "block", height: 18, borderRadius: 9, background: color, boxShadow: index === chapter.level ? `0 0 0 ${4 * second}px ${AMBER}` : "none" }} />
          ))}
        </div>
        <span style={mono(fitSize(chapter.support, [[24, 20], [30, 17]], 15), 800, { letterSpacing: ".08em", color: DEEP })}>{chapter.support}</span>
      </div>
    </div>
  );
}

function TerrainChapter({ chapter, state }: { chapter: LundiChapterOf<"terrain">; state: LundiFrameState }) {
  return (
    <div style={column(236, 24)}>
      <span style={{ fontSize: fitSize(chapter.hero, [[10, 76], [18, 64], [24, 52]], 44), lineHeight: 1, fontWeight: 800, letterSpacing: "-.02em", color: DEEP, ...reveal(getLundiReveal(state, 0)) }}>{chapter.hero}</span>
      {chapter.plate ? (
        <Plate style={reveal(getLundiReveal(state, 1))}>
          <span style={mono(fitSize(chapter.plate, [[22, 20], [28, 17]], 15), 800, { letterSpacing: ".06em", whiteSpace: "nowrap" })}>{chapter.plate}</span>
        </Plate>
      ) : null}
    </div>
  );
}

function TimeChapter({ chapter, state }: { chapter: LundiChapterOf<"time">; state: LundiFrameState }) {
  return (
    <div style={column(236, 24)}>
      <div style={{ display: "flex", alignItems: "center", height: 128, padding: "0 64px 0 26px", background: WOOD, color: WOOD_INK, ...arrow(36), ...reveal(getLundiReveal(state, 0)) }}>
        <span style={{ fontSize: 104, lineHeight: 1, fontWeight: 800, whiteSpace: "nowrap" }}>{countUpLundiLabel(chapter.hero, getLundiCount(state, 0))}</span>
      </div>
      <span style={{ ...mono(fitSize(chapter.support, [[38, 18], [44, 16]], 14), 800, { letterSpacing: ".04em", color: DEEP, whiteSpace: "nowrap" }), ...reveal(getLundiReveal(state, 1)) }}>{chapter.support}</span>
    </div>
  );
}

function FinishChapter({ state }: { state: LundiFrameState }) {
  const first = getLundiReveal(state, 0);
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- captured by html-to-image, which needs a plain image */}
      <img src="/branding/pace-yourself-logo-mark-white-transparent.png" alt="Pace Yourself" width={76} height={76} style={{ position: "absolute", left: 40, top: 164, width: 76, height: 76, display: "block", opacity: first }} />
      <div style={column(284, 24)}>
        <h1 style={{ margin: 0, fontSize: 60, lineHeight: 1, fontWeight: 800, letterSpacing: "-.02em", color: CREAM, ...reveal(first) }}>Ton plan<br />est prêt.</h1>
        <span style={{ fontSize: 27, fontWeight: 700, color: "#D5E2C4", ...reveal(getLundiReveal(state, 1)) }}>Dans l’appli Pace Yourself</span>
        <Plate style={reveal(getLundiReveal(state, 2))}>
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
// Track

/** The strip of sky above the ground: hidden where the chapter already paints a sky or the night. */
const stripSky = (id: LundiChapterId) => (id === "weather" || id === "finish" ? 0 : 1);

function Track({ snapshot, state }: { snapshot: LundiSnapshot; state: LundiFrameState }) {
  const posts = getLundiPostXs(snapshot.chapters.length);
  const finishing = state.segment.id === "finish";
  // The track turns to its night colours as the end card fades in.
  const dark = finishing ? state.enter : 0;
  const post = dark > 0.5 ? "#D5E2C4" : WOOD_INK;
  const active = state.activePost >= 0 ? snapshot.chapters[state.activePost + 1] : null;
  const activeLabel = active && active.id !== "hook" && active.id !== "finish" ? LUNDI_TRACK_LABELS[active.id] : null;
  const activeX = state.activePost >= 0 ? posts[state.activePost] : 0;
  const previousSky = stripSky(state.segment.index > 0 ? snapshot.chapters[state.segment.index - 1].id : state.segment.id);
  return (
    <>
      <div style={{ position: "absolute", left: 0, top: TRACK_TOP, width: LUNDI_FRAME_SIZE.width, height: GROUND_Y, background: `linear-gradient(180deg,${SAND},#CFE3EE)`, opacity: previousSky + (stripSky(state.segment.id) - previousSky) * state.enter }} />
      <svg aria-hidden="true" viewBox="0 0 540 340" style={{ position: "absolute", left: 0, top: TRACK_TOP, width: LUNDI_FRAME_SIZE.width, height: 340 }}>
        <path d="M0 150 L0 116 Q70 92 140 108 T290 100 T430 104 T540 94 L540 150 Z" fill={dark > 0.5 ? "#3F6B1F" : "#8FB06E"} opacity={0.55 + 0.25 * dark} />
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
              {isActive ? null : <rect x={x - 9} y="114" width="18" height="12" rx="2" fill={passed ? (dark > 0.5 ? OLIVE : FOREST) : "#E2CFA3"} stroke={passed ? "none" : "#8A7A5A"} strokeWidth="2" />}
            </g>
          );
        })}
        <path d={`M${LUNDI_TRACK.finishX} ${GROUND_Y} L${LUNDI_TRACK.finishX} 100`} fill="none" stroke={post} strokeWidth="4" strokeLinecap="round" />
        <path d={`M${LUNDI_TRACK.finishX + 2} 100 L${LUNDI_TRACK.finishX + 28} 109 L${LUNDI_TRACK.finishX + 2} 118 Z`} fill={finishing && state.runnerX >= LUNDI_TRACK.finishX - 1 ? AMBER : CREAM} stroke={post} strokeWidth="2" strokeLinejoin="round" />
        <circle cx={state.runnerX} cy={GROUND_Y} r="9" fill={AMBER} stroke={CREAM} strokeWidth="3" />
      </svg>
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

export const LundiReelFrame = forwardRef<HTMLDivElement, LundiReelFrameProps>(function LundiReelFrame(
  { snapshot, timeline, timeMs, fontClassName, subtitles = true },
  ref,
) {
  const state = getLundiFrameState(timeline, timeMs);
  const { chapter } = state.segment;
  const previous = state.segment.index > 0 ? snapshot.chapters[state.segment.index - 1] : null;
  const dark = chapter.id === "finish";
  const showHeader = chapter.id !== "hook" && chapter.id !== "finish";
  return (
    <div ref={ref} className={fontClassName} style={{ position: "relative", width: LUNDI_FRAME_SIZE.width, height: LUNDI_FRAME_SIZE.height, overflow: "hidden", boxSizing: "border-box", background: BACKGROUNDS[previous?.id ?? chapter.id], color: dark ? CREAM : "#1F2410", fontFamily: SANS, WebkitFontSmoothing: "antialiased" }}>
      <div style={{ position: "absolute", inset: 0, background: BACKGROUNDS[chapter.id], opacity: state.enter }} />
      {showHeader ? (
        <div style={{ position: "absolute", left: 40, right: 40, top: 164, display: "flex", gap: 12, alignItems: "center" }}>
          <Blaze />
          {chapter.id === "where" ? null : <div style={mono(16, 800, { letterSpacing: ".12em", color: chapter.id === "weather" ? DEEP : FOREST, opacity: previous?.id === "where" ? state.enter : 1 })}>{snapshot.raceLabel}</div>}
        </div>
      ) : null}
      <div style={{ position: "absolute", inset: 0, opacity: state.presence }}>{renderChapter(chapter, state)}</div>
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

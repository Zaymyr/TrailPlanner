/**
 * Row heights of the Courses list, computed instead of measured.
 *
 * The date scrubber jumps to rows that were never rendered, so the FlatList needs
 * `getItemLayout`. Every catalog row is therefore given the exact height returned
 * here: list offsets are right by construction, whatever the platform draws.
 * Constants mirror the `catalog` variant of `RaceEventSummaryCard`.
 */

/** Space above every row; replaces the list `gap`, which `getItemLayout` cannot describe. */
export const CATALOG_ROW_GAP = 16;
export const CATALOG_NAME_FONT_SIZE = 16;
export const CATALOG_NAME_LINE_HEIGHT = 20;
export const CATALOG_META_LINE_HEIGHT = 18;
export const CATALOG_FIGURES_LINE_HEIGHT = 20;
export const CATALOG_FIGURES_MIN_HEIGHT = 24;
export const CATALOG_SUPPORT_LINE_HEIGHT = 18;
export const CATALOG_SUPPORT_MARGIN_TOP = 8;
export const CATALOG_MONTH_LINE_HEIGHT = 18;
export const CATALOG_MONTH_MARGIN_TOP = 4;

const LIST_GUTTERS = 32;
const CARD_BORDERS = 2;
const CARD_PADDING = 28;
const CARD_RAIL_WIDTH = 64;
const CARD_SECTION_GAP = 10;
const HEADER_LINE_GAP = 3;
const NAME_ROW_GAP = 8;
/** 44pt heart minus its negative right margin. */
const HEART_WIDTH = 34;
const BADGE_HEIGHT = 24;
const BADGE_ROW_MARGINS = 10;
const BADGE_GAP = 8;
/** Notched tab plus the label padding of `StatusPill`. */
const BADGE_CHROME_WIDTH = 30;
/** JetBrains Mono at 11pt with its 0.9 letter spacing. */
const BADGE_CHAR_WIDTH = 7.6;
/** Margin on the computed name width: a spare blank line beats a cut name. */
const NAME_WIDTH_SAFETY = 1.01;

/**
 * Glyph advances of Bricolage Grotesque Bold in em, rounded up (read from the
 * bundled font file). Kerning is ignored: the safety margin covers it.
 */
const NAME_GLYPHS: [chars: string, em: number][] = [
  ["'", 0.18],
  [',', 0.20],
  ['’', 0.21],
  [';', 0.22],
  [' ', 0.23],
  ['.', 0.24],
  [':', 0.25],
  ['il|', 0.28],
  ['j', 0.29],
  ['I!', 0.30],
  [')', 0.32],
  ['(', 0.33],
  ['1', 0.35],
  ['-°', 0.36],
  ['/', 0.37],
  ['J', 0.38],
  ['ft', 0.40],
  ['?', 0.43],
  ['r', 0.44],
  ['L7', 0.51],
  ['z+', 0.53],
  ['–', 0.54],
  ['s', 0.55],
  ['cx', 0.57],
  ['vTZ', 0.58],
  ['ae', 0.59],
  ['kF', 0.60],
  ['goy235', 0.61],
  ['uE4', 0.63],
  ['bdhnpq', 0.64],
  ['PY', 0.65],
  ['S689', 0.66],
  ['0', 0.67],
  ['CRV', 0.68],
  ['BK', 0.69],
  ['ADX', 0.70],
  ['GHOQU', 0.73],
  ['&', 0.76],
  ['N', 0.78],
  ['—', 0.81],
  ['w', 0.87],
  ['M', 0.94],
  ['m', 0.95],
  ['W', 0.99],
];
const NAME_GLYPH_EM = new Map(NAME_GLYPHS.flatMap(([chars, em]) => [...chars].map((char) => [char, em] as const)));

/** Accents are dropped (same advance as the bare letter); unknown glyphs count as a full em. */
function charWidthEm(char: string) {
  return NAME_GLYPH_EM.get(char.normalize('NFD').charAt(0)) ?? 1;
}

function textWidth(text: string, fontSize: number) {
  let width = 0;
  for (const char of text) width += charWidthEm(char) * fontSize;
  return width * NAME_WIDTH_SAFETY;
}

/** 1 or 2: the card never shows more than two title lines. */
export function estimateCatalogNameLines(name: string, availableWidth: number, fontScale: number): 1 | 2 {
  return textWidth(name.trim(), CATALOG_NAME_FONT_SIZE * fontScale) <= availableWidth ? 1 : 2;
}

export type CatalogCardShape = {
  name: string;
  /** Labels of the wristbands under the title (Livret, demo). */
  badges: string[];
  hasNewBadge: boolean;
  hasMeta: boolean;
  hasSupportLine: boolean;
};

export type CatalogViewport = { width: number; fontScale: number };

function badgeWidth(label: string, fontScale: number) {
  return BADGE_CHROME_WIDTH + label.length * BADGE_CHAR_WIDTH * fontScale;
}

/** Title lines and card height (without the gap above the row). */
export function getCatalogCardLayout(shape: CatalogCardShape, { width, fontScale }: CatalogViewport) {
  const contentWidth = width - LIST_GUTTERS - CARD_BORDERS - CARD_RAIL_WIDTH - CARD_PADDING;
  const nameWidth = contentWidth
    - (HEART_WIDTH + NAME_ROW_GAP)
    - (shape.hasNewBadge ? badgeWidth('NEW', fontScale) + NAME_ROW_GAP : 0);
  const nameLines = estimateCatalogNameLines(shape.name, nameWidth, fontScale);

  const nameHeight = Math.max(
    nameLines * CATALOG_NAME_LINE_HEIGHT * fontScale,
    shape.hasNewBadge ? BADGE_HEIGHT : 0,
  );
  const headerHeights = [nameHeight];
  if (shape.badges.length > 0) {
    const badgesWidth = shape.badges.reduce((sum, label) => sum + badgeWidth(label, fontScale), 0)
      + BADGE_GAP * (shape.badges.length - 1);
    const badgeLines = badgesWidth > contentWidth ? shape.badges.length : 1;
    headerHeights.push(badgeLines * BADGE_HEIGHT + (badgeLines - 1) * BADGE_GAP + BADGE_ROW_MARGINS);
  }
  if (shape.hasMeta) headerHeights.push(CATALOG_META_LINE_HEIGHT * fontScale);
  const headerHeight = headerHeights.reduce((sum, value) => sum + value, 0)
    + HEADER_LINE_GAP * (headerHeights.length - 1);

  const figuresHeight = Math.max(CATALOG_FIGURES_MIN_HEIGHT, CATALOG_FIGURES_LINE_HEIGHT * fontScale)
    + (shape.hasSupportLine ? CATALOG_SUPPORT_MARGIN_TOP + CATALOG_SUPPORT_LINE_HEIGHT * fontScale : 0);

  return {
    nameLines,
    height: Math.ceil(CARD_BORDERS + CARD_PADDING + headerHeight + CARD_SECTION_GAP + figuresHeight),
  };
}

export function getCatalogMonthHeaderHeight(fontScale: number) {
  return Math.ceil(CATALOG_MONTH_MARGIN_TOP + CATALOG_MONTH_LINE_HEIGHT * fontScale);
}

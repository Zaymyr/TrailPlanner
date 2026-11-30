import type { MobileTranslations } from '../locales/types';
import type { SpotlightRect } from './helpTutorial';

export type RacebookTourTabKey = 'gear' | 'bib' | 'course' | 'access' | 'services';
export type RacebookTourCourseTabKey = 'route' | 'start-waves' | 'aid-stations' | 'relay' | 'awards';

/** Measured zones of the RaceBook screen the tour can highlight. */
export type RacebookTourTargetKey =
  | 'lastMinute'
  | 'tabBar'
  | 'tabContent'
  | 'courseTabs'
  | 'emergency'
  | 'links';

export type RacebookTourStepKey =
  | 'lastMinute'
  | 'tabBar'
  | 'gear'
  | 'bib'
  | 'course'
  | 'courseTabs'
  | 'access'
  | 'services'
  | 'emergency'
  | 'links'
  | 'wrapUp';

/**
 * - `top`: hero expanded (scroll offset 0), for header and tab-bar zones.
 * - `lastMinute` / `content`: hero compact, the anchored block placed just
 *   below it so the highlighted zone is real, visible content.
 */
export type RacebookTourScroll = 'top' | 'lastMinute' | 'content';

export type RacebookTourStepSpec = {
  key: RacebookTourStepKey;
  /** Null for the centered wrap-up step. */
  target: RacebookTourTargetKey | null;
  /** Tab shown during the step; null keeps the current tab. */
  tab: RacebookTourTabKey | null;
  courseTab: RacebookTourCourseTabKey | null;
  scroll: RacebookTourScroll;
};

export type RacebookTourInput = {
  /** Kept for call-site compatibility: the three-step guide no longer points at the banner. */
  hasLastMinuteMessage: boolean;
  /** Header action worth pointing at: emergency call first, else organizer links. */
  headerTarget: 'emergency' | 'links' | null;
  tabs: RacebookTourTabKey[];
  /** Kept for call-site compatibility: the three-step guide no longer opens the course views. */
  courseTabs: RacebookTourCourseTabKey[];
};

export type RacebookGuideStepsCopy = MobileTranslations['onboarding']['guideSteps'];

/**
 * Copy of a guide step (`onboarding.guideSteps.runner*`), or null for a key the
 * three-step guide never emits (the caller keeps its fallback text).
 */
export function resolveRacebookTourStepCopy(
  key: RacebookTourStepKey,
  copy: RacebookGuideStepsCopy,
): { title: string; body: string } | null {
  switch (key) {
    case 'tabBar':
      return { title: copy.runnerInfoTitle, body: copy.runnerInfoBody };
    case 'gear':
      return { title: copy.runnerGearTitle, body: copy.runnerGearBody };
    case 'emergency':
      return { title: copy.runnerEmergencyTitle, body: copy.runnerEmergencyBody };
    default:
      return null;
  }
}

/**
 * Builds the three-step RaceBook guide from what this RaceBook actually shows:
 * the tab bar (what the tabs hold), the gear tab, then the emergency call.
 * Steps whose zone is missing (no gear tab, no organizer number) are skipped;
 * a RaceBook with none of them still gets a centered wrap-up so the guide can
 * be finished. Nothing repeats the onboarding screen.
 */
export function buildRacebookTourSteps({
  headerTarget,
  tabs,
}: RacebookTourInput): RacebookTourStepSpec[] {
  const steps: RacebookTourStepSpec[] = [];
  const firstTab = tabs[0] ?? null;

  if (tabs.length > 0) {
    steps.push({ key: 'tabBar', target: 'tabBar', tab: firstTab, courseTab: null, scroll: 'top' });
  }
  if (tabs.includes('gear')) {
    steps.push({ key: 'gear', target: 'tabContent', tab: 'gear', courseTab: null, scroll: 'content' });
  }
  if (headerTarget === 'emergency') {
    steps.push({ key: 'emergency', target: 'emergency', tab: null, courseTab: null, scroll: 'top' });
  }
  if (steps.length === 0) {
    steps.push({ key: 'wrapUp', target: null, tab: null, courseTab: null, scroll: 'top' });
  }
  return steps;
}

/**
 * Scroll offset that places an anchored block just below the compact hero.
 * The hero is always fully collapsed (offset >= collapseDistance) and the
 * offset never exceeds what the content can scroll.
 */
export function resolveRacebookTourScrollOffset({
  anchorY,
  collapseDistance,
  compactHeaderBottom,
  maxOffset,
}: {
  anchorY: number | null;
  collapseDistance: number;
  compactHeaderBottom: number;
  maxOffset: number;
}) {
  const desired = anchorY === null
    ? collapseDistance
    : Math.max(collapseDistance, anchorY - compactHeaderBottom - 12);
  return Math.max(0, Math.min(desired, Math.max(collapseDistance, maxOffset)));
}

/**
 * Keeps a measured zone inside the visible band (between the header and the
 * bottom navigation) and short enough to leave room for the tooltip card, so
 * the card never has to cover the highlighted content. Returns null when the
 * zone is not visible yet (the caller measures again).
 */
export function fitRacebookTourHighlight(
  rect: SpotlightRect | null,
  bounds: { top: number; bottom: number },
  minCardSpace: number,
): SpotlightRect | null {
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;

  const top = Math.max(rect.y, bounds.top);
  const bottom = Math.min(rect.y + rect.height, bounds.bottom);
  if (bottom - top < 8) return null;

  const maxHeight = Math.max(48, bounds.bottom - bounds.top - minCardSpace);
  return {
    x: rect.x,
    y: top,
    width: rect.width,
    height: Math.min(bottom - top, maxHeight),
  };
}

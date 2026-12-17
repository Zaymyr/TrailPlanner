import { ORGANIZER_FIELD_ATTRIBUTE } from "./field-anchor";
import type { OrganizerFieldTarget } from "./field-search-index";

const FOCUSABLE = "input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button[role=switch]:not([disabled]), button:not([disabled])";
const HIGHLIGHT_CLASSES = ["rounded-md", "ring-2", "ring-brand", "ring-offset-2", "ring-offset-background", "transition-shadow"];
const HIGHLIGHT_MS = 2000;
const WAIT_TIMEOUT_MS = 4000;
const EDITOR_ID = "organizer-onboarding-editor";

/** Escapes a value for a double-quoted attribute selector (CSS.escape is missing in some runtimes). */
const attributeValue = (value: string) => value.replace(/["\\]/g, "\\$&");

const isVisible = (element: Element) => element.getClientRects().length > 0;

const findVisible = (scope: ParentNode, selector: string) =>
  Array.from(scope.querySelectorAll<HTMLElement>(selector)).find(isVisible) ?? null;

/** Scrolls to a field, focuses its first control and highlights it for two seconds. */
export function revealOrganizerField(element: HTMLElement, options: { focusSelf?: boolean } = {}) {
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  const focusTarget = options.focusSelf ? element : element.matches(FOCUSABLE) ? element : element.querySelector<HTMLElement>(FOCUSABLE);
  focusTarget?.focus({ preventScroll: true });
  if (options.focusSelf) return;
  element.classList.add(...HIGHLIGHT_CLASSES);
  window.setTimeout(() => element.classList.remove(...HIGHLIGHT_CLASSES), HIGHLIGHT_MS);
}

/**
 * Waits for the target field to be rendered (modules load their data asynchronously), opening its
 * aid station first when needed, then reveals it. Falls back to the top of the editor when the field
 * never appears (inherited section, collapsed optional block, timeout). Returns a cancel function.
 */
export function waitAndRevealOrganizerField(target: OrganizerFieldTarget, onDone: () => void): () => void {
  let cancelled = false;
  let frame = 0;
  let stationClickedAt: number | null = null;
  const startedAt = performance.now();

  const finish = (element: HTMLElement | null) => {
    onDone();
    if (element) {
      revealOrganizerField(element);
      return;
    }
    const editor = document.getElementById(EDITOR_ID);
    if (editor) revealOrganizerField(editor, { focusSelf: true });
  };

  const step = () => {
    if (cancelled) return;
    const timedOut = performance.now() - startedAt > WAIT_TIMEOUT_MS;
    const root = document.getElementById(EDITOR_ID)?.parentElement ?? null;
    if (!root) {
      if (timedOut) finish(null);
      else frame = window.requestAnimationFrame(step);
      return;
    }
    if (target.stationKey && stationClickedAt === null) {
      const station = findVisible(root, `[data-organizer-station="${attributeValue(target.stationKey)}"]`);
      if (station) {
        station.click();
        stationClickedAt = performance.now();
      } else if (!timedOut) {
        frame = window.requestAnimationFrame(step);
        return;
      }
    }
    // Opening a station re-renders its panel (in a full-screen sheet on mobile): let it settle.
    if (stationClickedAt !== null && performance.now() - stationClickedAt < 50) {
      frame = window.requestAnimationFrame(step);
      return;
    }
    const scope: ParentNode = target.stationKey ? document : root;
    const field = target.anchors
      .map((anchor) => findVisible(scope, `[${ORGANIZER_FIELD_ATTRIBUTE}="${attributeValue(anchor)}"]`))
      .find((element): element is HTMLElement => element !== null) ?? null;
    if (field || timedOut || target.anchors.length === 0) {
      finish(field);
      return;
    }
    frame = window.requestAnimationFrame(step);
  };

  // Show the module right away; the field itself is revealed as soon as it is rendered.
  document.getElementById(EDITOR_ID)?.scrollIntoView({ block: "start" });
  frame = window.requestAnimationFrame(step);
  return () => {
    cancelled = true;
    window.cancelAnimationFrame(frame);
  };
}

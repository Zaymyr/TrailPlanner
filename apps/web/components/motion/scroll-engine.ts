/**
 * Shared scroll engine of the landing pages: one passive scroll listener and one
 * IntersectionObserver for every scene and reveal, instead of one per element.
 */

export type SceneRange = "pin" | "view";

type Scene = {
  element: HTMLElement;
  range: SceneRange;
  onProgress?: (progress: number, element: HTMLElement) => void;
  last: number;
};

const scenes = new Set<Scene>();
let frame = 0;
let listening = false;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * "pin": 0 when the scene top reaches the viewport top, 1 when its bottom reaches the viewport bottom
 * (the travel of a sticky child). "view": 0 when the scene enters the viewport, 1 when it has left it.
 */
export const computeSceneProgress = (range: SceneRange, top: number, height: number, viewportHeight: number) => {
  if (range === "pin") {
    const travel = height - viewportHeight;
    if (travel <= 0) return top <= 0 ? 1 : 0;
    return clamp01(-top / travel);
  }
  return clamp01((viewportHeight - top) / (viewportHeight + height));
};

const measure = () => {
  frame = 0;
  const viewportHeight = window.innerHeight;
  scenes.forEach((scene) => {
    const rect = scene.element.getBoundingClientRect();
    const progress = computeSceneProgress(scene.range, rect.top, rect.height, viewportHeight);
    if (Math.abs(progress - scene.last) < 0.0005) return;
    scene.last = progress;
    scene.element.style.setProperty("--p", progress.toFixed(4));
    scene.onProgress?.(progress, scene.element);
  });
};

const schedule = () => {
  if (frame === 0) frame = window.requestAnimationFrame(measure);
};

export const registerScene = (
  element: HTMLElement,
  range: SceneRange,
  onProgress?: (progress: number, element: HTMLElement) => void,
) => {
  const scene: Scene = { element, range, onProgress, last: -1 };
  scenes.add(scene);
  if (!listening) {
    listening = true;
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
  }
  schedule();
  return () => {
    scenes.delete(scene);
    if (scenes.size === 0 && listening) {
      listening = false;
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    }
  };
};

const revealCallbacks = new Map<Element, () => void>();
let revealObserver: IntersectionObserver | null = null;

/** Calls `onEnter` once, the first time the element comes into the lower part of the viewport. */
export const observeEnter = (element: Element, onEnter: () => void) => {
  if (typeof IntersectionObserver === "undefined") {
    onEnter();
    return () => undefined;
  }
  revealObserver ??= new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const callback = revealCallbacks.get(entry.target);
        revealCallbacks.delete(entry.target);
        revealObserver?.unobserve(entry.target);
        callback?.();
      });
    },
    { rootMargin: "0px 0px -12% 0px", threshold: 0.05 },
  );
  revealCallbacks.set(element, onEnter);
  revealObserver.observe(element);
  return () => {
    revealCallbacks.delete(element);
    revealObserver?.unobserve(element);
  };
};

/**
 * A pinned scene grows several viewports tall once it goes live. A visitor who arrived on a deep
 * link (`/organisateurs#preuve-sociale`) below such a scene would then sit above their target in
 * browsers without scroll anchoring (Safari). `isAtHashTarget` is read before the scene grows,
 * `scrollToHashTarget` puts the target back afterwards.
 */
const hashTarget = () => {
  const id = decodeURIComponent(window.location.hash.slice(1));
  return id ? document.getElementById(id) : null;
};

export const isAtHashTarget = (scene: HTMLElement) => {
  const target = hashTarget();
  if (!target || !(scene.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING)) return false;
  return Math.abs(target.getBoundingClientRect().top) < 160;
};

export const scrollToHashTarget = () => {
  hashTarget()?.scrollIntoView();
};

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** True when the element already shows in the viewport: it must never be hidden after mount. */
export const isInViewport = (element: Element) => element.getBoundingClientRect().top < window.innerHeight * 0.92;

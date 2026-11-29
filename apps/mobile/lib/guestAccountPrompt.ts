export type GuestAccountPromptSource = 'plan_creation' | 'race_favorite';

/** How the guest left the sheet without choosing an account action. */
export type GuestAccountPromptDismissMethod = 'later' | 'back' | 'backdrop';

export type GuestAccountPromptRequest = {
  source: GuestAccountPromptSource;
  title: string;
  message: string;
  /** Runs after the sheet closed without an account action (later, hardware back or backdrop). */
  onDismiss?: (method: GuestAccountPromptDismissMethod) => void;
};

export type GuestPromptExit =
  | { kind: 'stay' }
  | { kind: 'back' }
  | { kind: 'replace'; href: string };

export const GUEST_PROMPT_FALLBACK_HREF = '/(app)/catalog';

/**
 * Where the guest lands when the account wall is dismissed.
 *
 * Plan creation has no content of its own behind the wall, so the guest must always
 * leave it: to the screen that opened it when that origin is known (the RaceBook
 * opens `plan/new` with a replace, which leaves no history entry to go back to),
 * otherwise back when the navigator can, otherwise to the catalog. A favorite wall
 * sits on top of the screen that raised it, so closing the sheet is enough.
 */
export function resolveGuestPromptExit({
  source,
  canGoBack,
  originHref,
}: {
  source: GuestAccountPromptSource;
  canGoBack: boolean;
  originHref?: string | null;
}): GuestPromptExit {
  if (source !== 'plan_creation') return { kind: 'stay' };
  if (originHref) return { kind: 'replace', href: originHref };
  if (canGoBack) return { kind: 'back' };
  return { kind: 'replace', href: GUEST_PROMPT_FALLBACK_HREF };
}

/**
 * The RaceBook that opened `plan/new` (it passes its active tabs), so leaving the wall
 * returns to the same Livret section. Null when `plan/new` was not opened from a RaceBook.
 */
export function racebookOriginHref({
  raceId,
  racebookTab,
  racebookCourseTab,
}: {
  raceId?: string | null;
  racebookTab?: string | null;
  racebookCourseTab?: string | null;
}): string | null {
  if (!raceId || !racebookTab) return null;
  const params = new URLSearchParams({ tab: racebookTab });
  if (racebookCourseTab) params.set('courseTab', racebookCourseTab);
  return `/(app)/race/${encodeURIComponent(raceId)}/racebook?${params.toString()}`;
}

type Listener = () => void;

let currentRequest: GuestAccountPromptRequest | null = null;
const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((listener) => listener());
}

/** Single-slot store read by the sheet host mounted once in the root layout. */
export function showGuestAccountPrompt(request: GuestAccountPromptRequest) {
  currentRequest = request;
  emit();
}

export function hideGuestAccountPrompt() {
  if (!currentRequest) return;
  currentRequest = null;
  emit();
}

export function getGuestAccountPrompt() {
  return currentRequest;
}

export function subscribeGuestAccountPrompt(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

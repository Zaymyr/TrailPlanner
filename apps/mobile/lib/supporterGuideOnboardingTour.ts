import type { MobileTranslations } from '../locales/types';
import type { SupporterGuideSection } from './supporterGuide';

/** Measured zones of the Livret supporter screen the tour can highlight. */
export type SupporterTourTargetKey = 'tabBar' | 'tabContent' | 'emergency';

export type SupporterTourStepKey = 'tabBar' | SupporterGuideSection | 'emergency' | 'wrapUp';

export type SupporterTourStepSpec = {
  key: SupporterTourStepKey;
  /** Null for the centered wrap-up step. */
  target: SupporterTourTargetKey | null;
  /** Section shown during the step; null keeps the current one. */
  section: SupporterGuideSection | null;
  /** `top`: hero expanded; `content`: hero compact, the section placed just below it. */
  scroll: 'top' | 'content';
};

/** The sections the three-step guide walks, in tab-bar order. */
export const SUPPORTER_GUIDE_TOUR_SECTIONS = ['programme', 'follow', 'practical'] as const satisfies readonly SupporterGuideSection[];

export type SupporterGuideStepsCopy = MobileTranslations['onboarding']['guideSteps'];

/**
 * Copy of a guide step (`onboarding.guideSteps.supporter*`), or null for a key
 * the three-step guide never emits (the caller keeps its fallback text).
 */
export function resolveSupporterTourStepCopy(
  key: SupporterTourStepKey,
  copy: SupporterGuideStepsCopy,
): { title: string; body: string } | null {
  switch (key) {
    case 'programme':
      return { title: copy.supporterProgrammeTitle, body: copy.supporterProgrammeBody };
    case 'follow':
      return { title: copy.supporterFollowTitle, body: copy.supporterFollowBody };
    case 'practical':
      return { title: copy.supporterPracticalTitle, body: copy.supporterPracticalBody };
    default:
      return null;
  }
}

/**
 * Three-step Livret supporter guide: Programme, Suivre, Pratique, in tab-bar
 * order, each only when this guide shows the section. A guide with none of them
 * still gets a centered wrap-up so the guide can be finished. Nothing repeats
 * the onboarding screen.
 */
export function buildSupporterGuideTourSteps({
  sections,
}: {
  sections: SupporterGuideSection[];
  /** Kept for call-site compatibility: the three-step guide no longer points at the emergency call. */
  hasEmergency?: boolean;
}): SupporterTourStepSpec[] {
  const steps: SupporterTourStepSpec[] = SUPPORTER_GUIDE_TOUR_SECTIONS
    .filter((section) => sections.includes(section))
    .map((section) => ({ key: section, target: 'tabContent', section, scroll: 'content' }));

  if (steps.length === 0) {
    steps.push({ key: 'wrapUp', target: null, section: null, scroll: 'top' });
  }
  return steps;
}

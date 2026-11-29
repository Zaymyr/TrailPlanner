import { describe, expect, it } from 'vitest';

import { fr } from '../locales/fr';
import { buildSupporterGuideTourSteps, resolveSupporterTourStepCopy } from './supporterGuideOnboardingTour';

describe('buildSupporterGuideTourSteps', () => {
  it('walks Programme, Follow and Practical in tab-bar order, three steps at most', () => {
    const steps = buildSupporterGuideTourSteps({
      sections: ['programme', 'follow', 'onsite', 'stay', 'practical'],
      hasEmergency: true,
    });
    expect(steps.map((step) => step.key)).toEqual(['programme', 'follow', 'practical']);
    expect(steps[1]).toEqual({ key: 'follow', target: 'tabContent', section: 'follow', scroll: 'content' });
  });

  it('skips the sections this guide does not show', () => {
    expect(buildSupporterGuideTourSteps({ sections: ['programme', 'practical'], hasEmergency: false }).map((step) => step.key))
      .toEqual(['programme', 'practical']);
  });

  it('does not repeat the onboarding screen with a tab-bar or wrap-up step', () => {
    const keys = buildSupporterGuideTourSteps({ sections: ['programme', 'follow', 'practical'], hasEmergency: true }).map((step) => step.key);
    expect(keys).not.toContain('tabBar');
    expect(keys).not.toContain('wrapUp');
  });

  it('still ends on a centered wrap-up when no section is visible', () => {
    expect(buildSupporterGuideTourSteps({ sections: [], hasEmergency: false }))
      .toEqual([{ key: 'wrapUp', target: null, section: null, scroll: 'top' }]);
  });
});

describe('resolveSupporterTourStepCopy', () => {
  it('reads the three guide steps from onboarding.guideSteps', () => {
    const copy = fr.onboarding.guideSteps;
    expect(resolveSupporterTourStepCopy('programme', copy)).toEqual({ title: copy.supporterProgrammeTitle, body: copy.supporterProgrammeBody });
    expect(resolveSupporterTourStepCopy('follow', copy)?.title).toBe(copy.supporterFollowTitle);
    expect(resolveSupporterTourStepCopy('practical', copy)?.body).toBe(copy.supporterPracticalBody);
  });

  it('leaves the other keys to the caller', () => {
    expect(resolveSupporterTourStepCopy('onsite', fr.onboarding.guideSteps)).toBeNull();
    expect(resolveSupporterTourStepCopy('wrapUp', fr.onboarding.guideSteps)).toBeNull();
  });
});

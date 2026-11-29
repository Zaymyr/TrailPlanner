import { describe, expect, it } from 'vitest';

import { fr } from '../locales/fr';
import {
  buildRacebookTourSteps,
  fitRacebookTourHighlight,
  resolveRacebookTourScrollOffset,
  resolveRacebookTourStepCopy,
} from './racebookOnboardingTour';

const ALL_TABS = ['gear', 'bib', 'course', 'access', 'services'] as const;

describe('buildRacebookTourSteps', () => {
  it('walks the tab bar, the gear tab and the emergency call: three steps', () => {
    const steps = buildRacebookTourSteps({
      hasLastMinuteMessage: true,
      headerTarget: 'emergency',
      tabs: [...ALL_TABS],
      courseTabs: ['route', 'aid-stations', 'relay'],
    });

    expect(steps.map((step) => step.key)).toEqual(['tabBar', 'gear', 'emergency']);
    expect(steps[0]).toMatchObject({ target: 'tabBar', tab: 'gear', scroll: 'top' });
    expect(steps[1]).toMatchObject({ target: 'tabContent', tab: 'gear', scroll: 'content' });
    expect(steps[2]).toMatchObject({ target: 'emergency', scroll: 'top' });
  });

  it('skips the zones this RaceBook does not show', () => {
    const steps = buildRacebookTourSteps({
      hasLastMinuteMessage: false,
      headerTarget: null,
      tabs: ['bib', 'course'],
      courseTabs: ['route'],
    });

    expect(steps.map((step) => step.key)).toEqual(['tabBar']);
  });

  it('does not point at organizer links, whose copy is about the emergency number', () => {
    const steps = buildRacebookTourSteps({
      hasLastMinuteMessage: false,
      headerTarget: 'links',
      tabs: ['gear'],
      courseTabs: [],
    });

    expect(steps.map((step) => step.key)).toEqual(['tabBar', 'gear']);
  });

  it('still ends on a centered wrap-up when no zone is available', () => {
    const steps = buildRacebookTourSteps({
      hasLastMinuteMessage: false,
      headerTarget: null,
      tabs: [],
      courseTabs: [],
    });

    expect(steps).toEqual([{ key: 'wrapUp', target: null, tab: null, courseTab: null, scroll: 'top' }]);
  });
});

describe('resolveRacebookTourStepCopy', () => {
  it('reads the three guide steps from onboarding.guideSteps', () => {
    const copy = fr.onboarding.guideSteps;
    expect(resolveRacebookTourStepCopy('tabBar', copy)).toEqual({ title: copy.runnerInfoTitle, body: copy.runnerInfoBody });
    expect(resolveRacebookTourStepCopy('gear', copy)?.title).toBe(copy.runnerGearTitle);
    expect(resolveRacebookTourStepCopy('emergency', copy)?.body).toBe(copy.runnerEmergencyBody);
  });

  it('leaves the other keys to the caller', () => {
    expect(resolveRacebookTourStepCopy('bib', fr.onboarding.guideSteps)).toBeNull();
    expect(resolveRacebookTourStepCopy('wrapUp', fr.onboarding.guideSteps)).toBeNull();
  });
});

describe('resolveRacebookTourScrollOffset', () => {
  it('collapses the hero at least fully', () => {
    expect(resolveRacebookTourScrollOffset({ anchorY: 300, collapseDistance: 200, compactHeaderBottom: 110, maxOffset: 900 })).toBe(200);
  });

  it('places a lower anchor just below the compact header', () => {
    expect(resolveRacebookTourScrollOffset({ anchorY: 600, collapseDistance: 200, compactHeaderBottom: 110, maxOffset: 900 })).toBe(478);
  });

  it('never scrolls past the content end', () => {
    expect(resolveRacebookTourScrollOffset({ anchorY: 900, collapseDistance: 200, compactHeaderBottom: 110, maxOffset: 350 })).toBe(350);
  });

  it('falls back to the collapse distance without an anchor', () => {
    expect(resolveRacebookTourScrollOffset({ anchorY: null, collapseDistance: 200, compactHeaderBottom: 110, maxOffset: 0 })).toBe(200);
  });
});

describe('fitRacebookTourHighlight', () => {
  const bounds = { top: 100, bottom: 700 };

  it('returns null for missing or hidden zones', () => {
    expect(fitRacebookTourHighlight(null, bounds, 260)).toBeNull();
    expect(fitRacebookTourHighlight({ x: 0, y: 720, width: 300, height: 80 }, bounds, 260)).toBeNull();
  });

  it('clips the zone to the visible band', () => {
    expect(fitRacebookTourHighlight({ x: 16, y: 60, width: 300, height: 100 }, bounds, 260))
      .toEqual({ x: 16, y: 100, width: 300, height: 60 });
  });

  it('leaves room for the tooltip card under a tall zone', () => {
    expect(fitRacebookTourHighlight({ x: 16, y: 120, width: 300, height: 2000 }, bounds, 260))
      .toEqual({ x: 16, y: 120, width: 300, height: 340 });
  });
});

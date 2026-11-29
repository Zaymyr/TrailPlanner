import { describe, expect, it, vi } from 'vitest';

import {
  GUEST_PROMPT_FALLBACK_HREF,
  getGuestAccountPrompt,
  hideGuestAccountPrompt,
  racebookOriginHref,
  resolveGuestPromptExit,
  showGuestAccountPrompt,
  subscribeGuestAccountPrompt,
} from './guestAccountPrompt';

describe('resolveGuestPromptExit', () => {
  it('goes back from plan creation when the navigator can', () => {
    expect(resolveGuestPromptExit({ source: 'plan_creation', canGoBack: true })).toEqual({ kind: 'back' });
  });

  it('falls back to the catalog when there is nothing to go back to', () => {
    expect(resolveGuestPromptExit({ source: 'plan_creation', canGoBack: false })).toEqual({
      kind: 'replace',
      href: GUEST_PROMPT_FALLBACK_HREF,
    });
  });

  it('returns to the known origin even when history says it can go back', () => {
    expect(
      resolveGuestPromptExit({
        source: 'plan_creation',
        canGoBack: true,
        originHref: '/(app)/race/abc/racebook',
      }),
    ).toEqual({ kind: 'replace', href: '/(app)/race/abc/racebook' });
  });

  it('leaves the screen in place for a favorite prompt', () => {
    expect(resolveGuestPromptExit({ source: 'race_favorite', canGoBack: false })).toEqual({ kind: 'stay' });
    expect(
      resolveGuestPromptExit({ source: 'race_favorite', canGoBack: true, originHref: '/(app)/catalog' }),
    ).toEqual({ kind: 'stay' });
  });
});

describe('racebookOriginHref', () => {
  it('rebuilds the RaceBook section that opened plan creation', () => {
    expect(racebookOriginHref({ raceId: 'r-1', racebookTab: 'course', racebookCourseTab: 'aid' })).toBe(
      '/(app)/race/r-1/racebook?tab=course&courseTab=aid',
    );
    expect(racebookOriginHref({ raceId: 'r-1', racebookTab: 'gear' })).toBe('/(app)/race/r-1/racebook?tab=gear');
  });

  it('has no origin when plan creation was not opened from a RaceBook', () => {
    expect(racebookOriginHref({ raceId: 'r-1' })).toBeNull();
    expect(racebookOriginHref({ racebookTab: 'gear' })).toBeNull();
  });
});

describe('guest account prompt store', () => {
  it('publishes the request to subscribers and clears it on hide', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeGuestAccountPrompt(listener);
    const request = { source: 'plan_creation' as const, title: 'Title', message: 'Body' };

    showGuestAccountPrompt(request);
    expect(getGuestAccountPrompt()).toBe(request);
    expect(listener).toHaveBeenCalledTimes(1);

    hideGuestAccountPrompt();
    expect(getGuestAccountPrompt()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);

    hideGuestAccountPrompt();
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    showGuestAccountPrompt(request);
    expect(listener).toHaveBeenCalledTimes(2);
    hideGuestAccountPrompt();
  });
});

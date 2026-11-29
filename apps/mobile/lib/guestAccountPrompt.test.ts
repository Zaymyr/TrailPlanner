import { describe, expect, it, vi } from 'vitest';

import {
  GUEST_PROMPT_FALLBACK_HREF,
  catalogOriginHref,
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

describe('catalog origin', () => {
  it('rebuilds the catalog link that reopens the event sheet', () => {
    expect(catalogOriginHref({ eventId: 'ev-1', nonce: 42 })).toBe('/(app)/catalog?eventId=ev-1&sheet=42');
    expect(catalogOriginHref({ eventId: null, nonce: 42 })).toBeNull();
  });

  it('navigates back to the catalog sheet when the wall opened from it', () => {
    expect(
      resolveGuestPromptExit({ source: 'plan_creation', canGoBack: true, catalogOriginHref: '/(app)/catalog?eventId=ev-1&sheet=42' }),
    ).toEqual({ kind: 'navigate', href: '/(app)/catalog?eventId=ev-1&sheet=42' });
  });

  it('prefers the RaceBook origin when both are known', () => {
    expect(
      resolveGuestPromptExit({ source: 'plan_creation', canGoBack: true, originHref: '/(app)/race/a/racebook', catalogOriginHref: '/(app)/catalog?eventId=e&sheet=1' }),
    ).toEqual({ kind: 'replace', href: '/(app)/race/a/racebook' });
  });

  it('leaves the Premium wall in place on dismissal', () => {
    expect(resolveGuestPromptExit({ source: 'premium', canGoBack: true })).toEqual({ kind: 'stay' });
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

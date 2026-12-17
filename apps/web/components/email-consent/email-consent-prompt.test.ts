import { describe, expect, it } from "vitest";

import { shouldShowEmailConsentPrompt } from "./email-consent-prompt";

const notAsked = { optedIn: false, optedInAt: null, optedOutAt: null, prompted: false };

describe("shouldShowEmailConsentPrompt", () => {
  it("opens for an account never asked", () => {
    expect(shouldShowEmailConsentPrompt({ consent: notAsked, pathname: "/", snoozed: false })).toBe(true);
  });

  it("stays closed once asked, consented, snoozed or before the consent is loaded", () => {
    expect(shouldShowEmailConsentPrompt({ consent: { ...notAsked, prompted: true }, pathname: "/", snoozed: false })).toBe(false);
    expect(shouldShowEmailConsentPrompt({ consent: { ...notAsked, optedIn: true }, pathname: "/", snoozed: false })).toBe(false);
    expect(shouldShowEmailConsentPrompt({ consent: notAsked, pathname: "/", snoozed: true })).toBe(false);
    expect(shouldShowEmailConsentPrompt({ consent: null, pathname: "/", snoozed: false })).toBe(false);
  });

  it("never opens on auth, admin or embedded screens", () => {
    for (const pathname of ["/sign-up", "/auth/callback", "/admin/system", "/embed/calculateur"]) {
      expect(shouldShowEmailConsentPrompt({ consent: notAsked, pathname, snoozed: false })).toBe(false);
    }
    expect(shouldShowEmailConsentPrompt({ consent: notAsked, pathname: "/courses/ut4m", snoozed: false })).toBe(true);
  });
});

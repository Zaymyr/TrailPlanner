import type { fr } from "./fr";

/**
 * The dictionary types are derived from the French dictionary, the reference
 * every text is first written in. To add a text: write it in `fr.ts`, then in
 * `en.ts`; TypeScript reports the language that misses it. Nothing has to be
 * declared here.
 *
 * A value that is an identifier and not a text (a page slug) is written
 * `as const` in `fr.ts`, so its type stays the exact identifier.
 *
 * The named types below only give a stable name to a branch of the dictionary
 * for the components that receive it as a prop.
 */

export type { Locale } from "@trailplanner/shared";

export const resourcePageSlugs = [
  "trail-nutrition-planner",
  "ultra-trail-fueling",
  "ravitaillement-trail",
  "hydration-trail-running",
] as const;

export type ResourcePageSlug = (typeof resourcePageSlugs)[number];

export type Translations = typeof fr;

export type HomeHeroTranslations = Translations["homeHero"];
export type MobileAppPromptTranslations = Translations["mobileAppPrompt"];
export type RacePlannerTranslations = Translations["racePlanner"];
export type OnboardingTranslations = RacePlannerTranslations["onboarding"];
export type OnboardingStep = OnboardingTranslations["steps"][number];
export type LandingPageTranslations = Translations["landing"];
export type PartnersPageTranslations = Translations["partners"];
export type LinksPageTranslations = Translations["links"];
export type ResourcePageCopy = Translations["resourcePages"][ResourcePageSlug];
export type AdminTranslations = Translations["admin"];
export type ProductSettingsTranslations = Translations["productSettings"];
export type ProfileTranslations = Translations["profile"];

export type AuthTranslations = Translations["auth"];
export type AuthSharedTranslations = AuthTranslations["shared"];
export type SignUpTranslations = AuthTranslations["signUp"];
export type SignInTranslations = AuthTranslations["signIn"];
export type PasswordResetRequestTranslations = AuthTranslations["passwordResetRequest"];
export type PasswordResetTranslations = AuthTranslations["passwordReset"];
export type SessionExpiredTranslations = AuthTranslations["sessionExpired"];
export type AuthCallbackTranslations = AuthTranslations["callback"];

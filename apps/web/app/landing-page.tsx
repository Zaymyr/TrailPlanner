"use client";

import { AudienceDoors } from "../components/landing/AudienceDoors";
import { GuideCards } from "../components/landing/GuideCards";
import { HeroSection } from "../components/landing/HeroSection";
import { HomeProofStrip } from "../components/landing/HomeProofStrip";
import { PublishFlowScene } from "../components/landing/PublishFlowScene";
import { RidgeDivider } from "../components/landing/TrailMarks";
import { getHomeLandingCopy } from "../components/landing/home-copy";
import { Reveal } from "../components/motion/Reveal";
import type { OrganizerSocialProof } from "../lib/organizer-social-proof";
import { useI18n } from "./i18n-provider";

type FeaturedGuideCard = {
  slug: string;
  title: string;
  excerpt: string;
  canonicalPath: string;
};

type LandingPageProps = {
  featuredGuides: FeaturedGuideCard[];
  socialProofs?: OrganizerSocialProof[];
};

/**
 * Mixed home page: one promise for both audiences, the scene explaining how one publication feeds
 * the two booklets, then the fork again. Runner detail lives on /coureurs, organizer detail on
 * /organisateurs.
 */
export function LandingPage({ featuredGuides, socialProofs = [] }: LandingPageProps) {
  const { locale, t } = useI18n();
  const landing = getHomeLandingCopy(locale, t.landing);

  return (
    <div className="-mx-4 space-y-16 overflow-x-clip px-4 pb-16 sm:-mx-6 sm:space-y-24 sm:px-6">
      <div className="space-y-4">
        <HeroSection hero={landing.hero} doors={landing.doors} />
        <HomeProofStrip proofs={socialProofs} copy={landing.proofStrip} />
      </div>

      <PublishFlowScene flow={landing.flow} />

      <section aria-labelledby="doors-title" className="space-y-8">
        <Reveal as="h2" id="doors-title" className="max-w-3xl text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-5xl">
          {landing.doors.closingTitle}
        </Reveal>
        <Reveal delay={120}>
          <AudienceDoors runner={landing.doors.runner} organizer={landing.doors.organizer} detailed />
        </Reveal>
      </section>

      <RidgeDivider />

      <GuideCards cardsHeading={landing.cardsHeading} cardCta={landing.cardCta} guides={featuredGuides} />
    </div>
  );
}

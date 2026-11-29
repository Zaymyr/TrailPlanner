import Link from "next/link";
import type { Route } from "next";

import type { OrganizerSocialProof } from "../../lib/organizer-social-proof";
import { CountUp } from "../motion/CountUp";
import type { HomeLandingCopy } from "./home-copy";
import { formatProofCount, ProofLogo } from "./ProofLogo";

type HomeProofStripProps = {
  proofs: OrganizerSocialProof[];
  copy: HomeLandingCopy["proofStrip"];
};

/** Compact proof reusing the published organizer social proofs; renders nothing without data. */
export function HomeProofStrip({ proofs, copy }: HomeProofStripProps) {
  const proof = proofs[0];
  if (!proof) return null;

  return (
    <Link
      href={"/organisateurs#preuve-sociale" as Route}
      className="flex flex-col gap-3 rounded-2xl border border-brand-border bg-card/90 p-4 shadow-sm transition hover:border-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:gap-5"
    >
      <div className="flex min-w-0 items-center gap-3">
        <ProofLogo proof={proof} className="h-12 w-12" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-brand">{copy.label}</p>
          <p className="truncate text-sm font-semibold text-foreground">{proof.eventName}</p>
        </div>
      </div>
      <dl className="flex flex-1 flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
        <div className="flex items-baseline gap-1.5">
          <dd className="text-lg font-semibold text-foreground"><CountUp value={proof.uniqueReaders} format={formatProofCount} /></dd>
          <dt>{copy.readers}</dt>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dd className="text-lg font-semibold text-foreground"><CountUp value={proof.totalOpens} format={formatProofCount} /></dd>
          <dt>{copy.opens}</dt>
        </div>
      </dl>
      <span className="text-sm font-semibold text-brand underline-offset-4">{copy.link}</span>
    </Link>
  );
}

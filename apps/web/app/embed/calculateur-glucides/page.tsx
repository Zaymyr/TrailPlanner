import type { Metadata } from "next";

import { BrandLogo } from "../../../components/BrandLogo";
import { CARB_CALCULATOR_PATH } from "../../../lib/carb-calculator-embed";
import { CarbCalculator } from "../../calculateur-glucides-trail/CarbCalculator";
import { noIndexMetadata } from "../../noindex-metadata";
import { EmbedResizeReporter } from "./EmbedResizeReporter";

// Framed on third-party sites by public/embed/calculateur-glucides.js. The crawlable link that
// credits Pace Yourself lives on the host page; this document stays out of the index.
export const metadata: Metadata = {
  title: "Calculateur de glucides trail — widget",
  alternates: { canonical: CARB_CALCULATOR_PATH },
  ...noIndexMetadata,
};

export default function CarbCalculatorEmbedPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-4 p-3 sm:p-4">
      <EmbedResizeReporter />
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
          Combien de glucides par heure en trail ?
        </h1>
        <a
          href={CARB_CALCULATOR_PATH}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-brand"
          aria-label="Ouvrir le calculateur sur Pace Yourself"
        >
          <BrandLogo className="text-sm" />
        </a>
      </header>
      <CarbCalculator variant="embed" />
    </main>
  );
}

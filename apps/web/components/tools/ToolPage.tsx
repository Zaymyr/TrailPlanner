import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { TOOLS_HUB_PATH } from "../../lib/public-tools";

/** Frame shared by the public tools: header, calculator, then the explanations and links that surround it. */
export function ToolPage({
  isHub = false,
  title,
  intro,
  calculator,
  structuredData = [],
  children,
}: {
  /** The `/outils` page itself, which has no link back to the list. */
  isHub?: boolean;
  title: string;
  intro: string;
  calculator: ReactNode;
  structuredData?: object[];
  children: ReactNode;
}) {
  return (
    <>
      {structuredData.map((data, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
        />
      ))}
      <div className="mx-auto w-full max-w-5xl space-y-10 px-0 py-4 sm:px-6 sm:py-10 lg:px-8">
        <header className="max-w-3xl space-y-4">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-brand">
            {isHub ? "Gratuits, sans compte" : <Link href={TOOLS_HUB_PATH as Route} className="hover:underline">Outils trail</Link>}
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl">{title}</h1>
          <p className="text-lg leading-8 text-muted-foreground">{intro}</p>
        </header>
        {calculator}
        {children}
      </div>
    </>
  );
}

export function ToolSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 space-y-4" aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`} className="text-2xl font-semibold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

export type ToolFaqItem = {
  question: string;
  answer: string;
  /** Study or page behind the answer. It stays out of the JSON-LD text. */
  source?: { label: string; href: string };
};

/** Visible questions; the page mirrors the same items in its `FAQPage` JSON-LD. */
export function ToolFaq({ items }: { items: ToolFaqItem[] }) {
  return (
    <ToolSection id="questions" title="Questions fréquentes">
      <div className="divide-y divide-border rounded-2xl border border-border bg-card px-4 sm:px-5">
        {items.map((item) => (
          <div key={item.question} className="space-y-1 py-4">
            <h3 className="font-semibold text-foreground">{item.question}</h3>
            <p className="text-sm leading-6 text-muted-foreground sm:text-base">{item.answer}</p>
            {item.source ? (
              <p className="text-sm leading-6 text-muted-foreground">
                Source :{" "}
                <a href={item.source.href} className="font-semibold text-brand hover:underline" rel="noopener" target="_blank">
                  {item.source.label}
                </a>
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </ToolSection>
  );
}

export type ToolLink = { href: string; label: string; description: string };

/** Next steps on the site: other tools, guides and catalogue pages. */
export function ToolNextSteps({ title, links }: { title: string; links: ToolLink[] }) {
  return (
    <ToolSection id="suite" title={title}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href as Route}
              className="block h-full rounded-xl border border-border bg-card px-4 py-3 transition hover:border-brand-border hover:bg-brand-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="block font-semibold text-brand">{link.label}</span>
              <span className="block text-sm leading-6 text-muted-foreground">{link.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </ToolSection>
  );
}

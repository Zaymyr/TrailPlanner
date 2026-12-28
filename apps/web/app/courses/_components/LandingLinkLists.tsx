import type { Route } from "next";
import Link from "next/link";

import type { LandingLinkGroup } from "../../../lib/race-landing-pages";

/**
 * Closed lists of the distance, region and month pages, the same wherever the site links to them.
 * Native <details>: the links stay in the server HTML for crawlers.
 */
export function LandingLinkLists({ groups }: { groups: LandingLinkGroup[] }) {
  return (
    <div className="grid items-start gap-3 md:grid-cols-3">
      {groups.filter((group) => group.links.length).map((group) => (
        <details key={group.heading} className="group/list rounded-2xl border border-border bg-card">
          <summary className="flex min-h-[3.25rem] cursor-pointer list-none items-center gap-3 rounded-2xl px-4 text-sm font-semibold text-foreground hover:bg-brand-surface/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <h3 className="flex-1">{group.heading}</h3>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open/list:rotate-180">
              <path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </summary>
          <ul className="divide-y divide-border border-t border-border">
            {group.links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href as Route}
                  aria-current={link.current ? "page" : undefined}
                  className={`flex min-h-11 items-center justify-between gap-3 px-4 text-sm hover:bg-brand-surface hover:text-brand ${link.current ? "font-semibold text-brand" : "text-foreground"}`}
                >
                  {link.label}
                  <span className="shrink-0 text-xs font-normal text-muted-foreground">{link.count} courses</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Route } from "next";
import { supportEmail } from "../app/support/copy";
import { PUBLIC_TOOLS, TOOLS_HUB_PATH } from "../lib/public-tools";

const linkClass = "flex min-h-11 items-center text-sm transition hover:text-[hsl(var(--success))] dark:hover:text-emerald-200";

export function SiteFooter() {
  const pathname = usePathname();
  const isEnglishPath = pathname === "/en/partners" || pathname.startsWith("/en/");
  const partnersHref = (isEnglishPath ? "/en/partners" : "/partenaires") as Route;
  const partnersLabel = isEnglishPath ? "For brands" : "Espace marques";
  const groups = [
    { title: isEnglishPath ? "Product" : "Produit", links: [[isEnglishPath ? "Races" : "Courses", "/courses"], [isEnglishPath ? "Race Book" : "Livret coureur", "/livret-coureur"], [isEnglishPath ? "Supporter Guide" : "Livret supporter", "/livret-supporter"], [isEnglishPath ? "Race planner" : "Planificateur", "/race-planner"]] },
    { title: isEnglishPath ? "Tools" : "Outils", links: [...PUBLIC_TOOLS.map((tool) => [isEnglishPath ? tool.footerLabel.en : tool.footerLabel.fr, tool.path] as const), [isEnglishPath ? "All tools" : "Tous les outils", TOOLS_HUB_PATH]] },
    { title: isEnglishPath ? "Resources" : "Ressources", links: [["Blog", "/blog"], [isEnglishPath ? "Methodology" : "Méthodologie", "/methodologie"], [isEnglishPath ? "Organizers" : "Organisateurs", "/organisateurs"]] },
    { title: isEnglishPath ? "Company" : "Entreprise", links: [[isEnglishPath ? "About" : "À propos", "/a-propos"], [partnersLabel, partnersHref], ["Contact", `mailto:${supportEmail}`]] },
    { title: isEnglishPath ? "Legal" : "Légal", links: [[isEnglishPath ? "Legal notice" : "Mentions légales", "/legal/mentions-legales"], ["CGU", "/legal/cgu"], ["CGV", "/legal/cgv"], [isEnglishPath ? "Privacy" : "Confidentialité", "/legal/privacy"]] },
  ] as const;

  return (
    <footer className="border-t border-border pt-6 text-muted-foreground">
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-[1.4fr_repeat(5,1fr)]">
        <div className="col-span-2 sm:col-span-1">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-foreground">Pace Yourself</p>
          <a className={linkClass} href={`mailto:${supportEmail}`}>{supportEmail}</a>
        </div>
        {groups.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <p className="text-sm font-semibold text-foreground">{group.title}</p>
            <div className="mt-1 grid">
              {group.links.map(([label, href]) => href.startsWith("mailto:") ? (
                <a key={href} className={linkClass} href={href}>{label}</a>
              ) : (
                <Link key={href} className={linkClass} href={href as Route}>{label}</Link>
              ))}
            </div>
          </nav>
        ))}
      </div>
    </footer>
  );
}

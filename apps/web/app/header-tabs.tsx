"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import type { Route } from "next";

import { isPublicToolPath, TOOLS_HUB_PATH } from "../lib/public-tools";
import { useOrganizerMembershipStatus } from "./hooks/useOrganizerMembershipStatus";
import { useVerifiedSession } from "./hooks/useVerifiedSession";
import { useI18n } from "./i18n-provider";

type TabItem = {
  label: string;
  href: Route;
  active: boolean;
};

const isActivePath = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

export function HeaderTabs() {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const { session } = useVerifiedSession();
  const { hasManagedRaces } = useOrganizerMembershipStatus(session?.accessToken);

  const coursesLabel = locale === "fr" ? "Courses" : "Races";
  // Visitors see the public offer name; signed-in users keep their workspace label.
  const organizerLabel = session ? (locale === "fr" ? "Espace organisateur" : "Organizer space") : (locale === "fr" ? "Organisateurs" : "Organizers");
  const organizerHref: Route = session ? (hasManagedRaces ? "/organizer" : "/organizers") : "/organisateurs";

  const tabItems: TabItem[] = useMemo(
    () => [
      {
        label: coursesLabel,
        href: "/courses" as Route,
        active: isActivePath(pathname, "/courses"),
      },
      {
        label: t.navigation.racePlanner,
        href: "/race-planner",
        active: isActivePath(pathname, "/race-planner"),
      },
      {
        label: t.navigation.tools,
        href: TOOLS_HUB_PATH as Route,
        active: isPublicToolPath(pathname),
      },
      {
        label: organizerLabel,
        href: organizerHref,
        active: isActivePath(pathname, "/organizer") || isActivePath(pathname, "/organizers") || isActivePath(pathname, "/organisateurs"),
      },
      {
        label: t.navigation.blog,
        href: "/blog",
        active: pathname.startsWith("/blog"),
      },
    ],
    [
      coursesLabel,
      organizerLabel,
      organizerHref,
      pathname,
      t.navigation.blog,
      t.navigation.racePlanner,
      t.navigation.tools,
    ]
  );

  const isPremiumActive = pathname === "/premium";

  return (
    <nav aria-label={t.navigation.menuLabel} className="flex items-center gap-1">
      {tabItems.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={`whitespace-nowrap rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
            item.active
              ? "border-brand-border bg-brand-surface text-brand shadow-sm dark:border-emerald-400/70 dark:bg-emerald-950/40 dark:text-emerald-50"
              : "border-transparent text-muted-foreground hover:bg-brand-surface/60 hover:text-brand dark:text-emerald-100 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-50"
          }`}
        >
          {item.label}
        </Link>
      ))}
      <Link
        href="/premium"
        aria-current={isPremiumActive ? "page" : undefined}
        className={`premium-glow whitespace-nowrap rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors ${
          isPremiumActive
            ? "border-amber-300/80 bg-amber-300/90 text-foreground shadow-sm dark:border-amber-300/60 dark:bg-amber-400/80 dark:text-slate-950"
            : "border-amber-200/70 bg-amber-300/75 text-foreground hover:bg-amber-300/90 dark:border-amber-300/40 dark:bg-amber-400/70 dark:text-slate-950 dark:hover:bg-amber-400/90"
        }`}
      >
        ✦ {t.navigation.premium}
      </Link>
    </nav>
  );
}

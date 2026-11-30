import Link from "next/link";
import type { Route } from "next";
import type { SVGProps } from "react";

import type { AudienceDoorCopy } from "./home-copy";
import { Blaze } from "./TrailMarks";

const IconArrowRight = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable="false" {...props}>
    <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const IconCheck = (props: SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" aria-hidden focusable="false" {...props}>
    <path d="m5 12 4 4L19 6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

type AudienceDoorsProps = {
  runner: AudienceDoorCopy;
  organizer: AudienceDoorCopy;
  /** Adds the three points of each audience (closing section); the hero keeps the doors compact. */
  detailed?: boolean;
  className?: string;
};

/**
 * The fork of the home page: one door per audience. Runners go to /coureurs, organizers to
 * /organisateurs. Each door is a single link so the whole surface is the target.
 */
export function AudienceDoors({ runner, organizer, detailed = false, className = "" }: AudienceDoorsProps) {
  const doors = [
    {
      key: "runner",
      href: "/coureurs",
      copy: runner,
      surface: "bg-brand text-brand-foreground shadow-[0_24px_60px_rgba(45,80,22,0.24)] hover:bg-brand-light",
      muted: "text-brand-foreground/80",
      accent: "text-pace-accent-olive",
      arrow: "bg-pace-accent-olive text-pace-brand-forestDark",
    },
    {
      key: "organizer",
      href: "/organisateurs",
      copy: organizer,
      surface: "border border-brand-border bg-card text-foreground shadow-[0_18px_45px_rgba(45,80,22,0.10)] hover:border-brand",
      muted: "text-muted-foreground",
      accent: "text-brand",
      arrow: "bg-brand text-brand-foreground",
    },
  ] as const;

  return (
    <div className={`grid gap-4 md:grid-cols-2 md:gap-5 ${className}`}>
      {doors.map((door) => (
        <Link
          key={door.key}
          href={door.href as Route}
          className={`group flex flex-col rounded-3xl p-6 text-left transition duration-300 hover:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:p-8 ${door.surface}`}
        >
          <span className={`flex items-center gap-3 text-sm font-semibold ${door.accent}`}>
            <Blaze />
            {door.copy.label}
          </span>
          <span className={`mt-3 block font-semibold leading-tight tracking-tight ${detailed ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl"}`}>
            {door.copy.title}
          </span>
          {detailed ? (
            <ul className={`mt-5 space-y-2.5 text-base ${door.muted}`}>
              {door.copy.points.map((point) => (
                <li key={point} className="flex gap-3">
                  <IconCheck className={`mt-1 h-4 w-4 flex-none ${door.accent}`} />
                  {point}
                </li>
              ))}
            </ul>
          ) : null}
          <span className="mt-6 flex flex-1 items-end justify-between gap-4 text-sm font-semibold">
            {door.copy.cta}
            <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-full transition duration-300 group-hover:translate-x-1.5 ${door.arrow}`}>
              <IconArrowRight className="h-4 w-4" />
            </span>
          </span>
        </Link>
      ))}
    </div>
  );
}

import type { ReactNode } from "react";

import { extractTextLinks } from "../../../../lib/public-racebook-text";
import type { LivretAccessBlock } from "../../../../lib/livret-access-format";
import type { LivretServiceCategory, PublicRacebook } from "../../../../lib/public-racebook-view";
import { AccessIcon, AlertIcon, BusIcon, CalendarIcon, CarIcon, ClockIcon, CourseIcon, DownloadIcon, InfoIcon, ExternalIcon, GlobeIcon, PeopleIcon, PhoneIcon, PinIcon, ServiceCategoryIcon } from "./icons";

/**
 * Presentational blocks shared by the web Livret coureur (race page) and the
 * web Livret supporter: same cards, same order as the app sections. Labels are
 * passed in so the bilingual supporter guide can localize them.
 */

export const LivretCard = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <div className={`rounded-2xl border border-border bg-card p-4 sm:p-5 ${className}`}>{children}</div>
);

export const LivretCardTitle = ({ children, icon }: { children: ReactNode; icon?: ReactNode }) => (
  <h3 className="flex items-center gap-2 text-base font-bold text-foreground">
    {icon ? <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-surface text-brand">{icon}</span> : null}
    {children}
  </h3>
);

/** Icon link to the GPX file, shown only when the organizer allowed the download (`gpxDisplay.allowDownload`). */
export const GpxDownloadLink = ({ href, label = "Télécharger le GPX" }: { href: string; label?: string }) => (
  <a
    href={href}
    download
    aria-label={label}
    title={label}
    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-brand-border bg-brand-surface text-brand transition hover:border-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
  >
    <DownloadIcon className="h-5 w-5" />
  </a>
);

export const LivretEmpty = ({ children }: { children: ReactNode }) => (
  <LivretCard><p className="text-sm text-muted-foreground">{children}</p></LivretCard>
);

export const LivretExternalAction = ({ href, children, icon }: { href: string; children: ReactNode; icon?: ReactNode }) => (
  <a
    href={href}
    target="_blank"
    rel="noopener noreferrer"
    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-brand-border bg-brand-surface px-3 text-sm font-semibold text-brand transition hover:border-brand"
  >
    {icon ?? <AccessIcon className="h-4 w-4" />}
    {children}
  </a>
);

export type LivretAccessLabels = {
  essential: string;
  locations: string;
  gettingThere: string;
  openMaps: string;
  generalMap: string;
  schedule: string;
  bookShuttle: string;
  openLink: string;
  empty: string;
};

const ACCESS_ROW_ICONS: Record<LivretAccessBlock["rows"][number]["kind"], (props: { className?: string }) => ReactNode> = {
  address: PinIcon,
  capacity: PeopleIcon,
  price: InfoIcon,
  days: CalendarIcon,
  time: ClockIcon,
  frequency: ClockIcon,
};

/** One block per structured parking or shuttle line: its own rows, note and labelled actions. */
function LivretAccessBlocks({ blocks, openLinkLabel }: { blocks: LivretAccessBlock[]; openLinkLabel: string }) {
  return (
    <ul className="divide-y divide-border rounded-xl border border-border">
      {blocks.map((block) => {
        const note = block.note ? extractTextLinks(block.note) : null;
        return (
          <li key={block.key} className="space-y-2 p-3">
            <p className="font-semibold text-foreground">{block.title}</p>
            {block.rows.length > 0 ? (
              <ul className="space-y-1">
                {block.rows.map((row) => {
                  const Icon = ACCESS_ROW_ICONS[row.kind];
                  return (
                    <li key={`${row.kind}-${row.value}`} className="flex items-start gap-2 text-sm leading-6 text-foreground">
                      <span className="mt-1 text-brand"><Icon className="h-4 w-4" /></span>
                      <span>{row.value}</span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            {note && note.text ? <p className="whitespace-pre-line text-sm leading-6 text-muted-foreground">{note.text}</p> : null}
            {block.actions.length > 0 || (note && note.links.length > 0) ? (
              <div className="flex flex-wrap gap-2">
                {block.actions.map((action) => (
                  <a
                    key={action.key}
                    href={action.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={action.ariaLabel}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-brand-border bg-brand-surface px-3 text-sm font-semibold text-brand transition hover:border-brand"
                  >
                    {action.kind === "booking" ? <ExternalIcon className="h-4 w-4" /> : <AccessIcon className="h-4 w-4" />}
                    {action.label}
                  </a>
                ))}
                {note?.links.map((link) => (
                  <LivretExternalAction key={link} href={link} icon={<ExternalIcon className="h-4 w-4" />}>{openLinkLabel}</LivretExternalAction>
                ))}
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Accès: « À retenir », « Départ et arrivée », « Venir sur place ». */
export function LivretAccessPanel({ access, labels }: { access: PublicRacebook["access"]; labels: LivretAccessLabels }) {
  const hasContent = access.locations.length > 0 || access.priorityItems.length > 0 || access.transports.length > 0 || Boolean(access.generalMapUrl);
  if (!hasContent) return <LivretEmpty>{labels.empty}</LivretEmpty>;
  return (
    <>
      {access.priorityItems.length > 0 ? (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <h3 className="flex items-center gap-2 text-base font-bold"><AlertIcon className="h-5 w-5 text-amber-700" />{labels.essential}</h3>
          <dl className="mt-2 divide-y divide-amber-200">
            {access.priorityItems.map((item) => (
              <div key={item.label} className="py-2 first:pt-0 last:pb-0">
                <dt className="text-xs font-bold uppercase tracking-wide text-amber-800">{item.label}</dt>
                <dd className="mt-0.5 whitespace-pre-line text-sm leading-6">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : null}

      {access.locations.length > 0 || access.generalMapUrl ? (
        <LivretCard className="space-y-4">
          <LivretCardTitle>{labels.locations}</LivretCardTitle>
          <ul className="divide-y divide-border">
            {access.locations.map((location) => (
              <li key={location.key} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-surface text-brand"><PinIcon className="h-[18px] w-[18px]" /></span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{location.label}</p>
                  <p className="font-semibold text-foreground">{location.value}</p>
                  {location.mapsUrl ? <LivretExternalAction href={location.mapsUrl}>{labels.openMaps}</LivretExternalAction> : null}
                </div>
              </li>
            ))}
          </ul>
          {access.generalMapUrl ? (
            <a
              href={access.generalMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-brand-foreground transition hover:bg-brand-light"
            >
              <CourseIcon className="h-[18px] w-[18px]" />{labels.generalMap}
            </a>
          ) : null}
        </LivretCard>
      ) : null}

      {access.transports.length > 0 ? (
        <LivretCard className="space-y-4">
          <LivretCardTitle>{labels.gettingThere}</LivretCardTitle>
          <ul className="divide-y divide-border">
            {access.transports.map((transport) => (
              <li key={transport.key} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-surface text-brand">
                  {transport.key === "parking" ? <CarIcon className="h-[18px] w-[18px]" /> : <BusIcon className="h-[18px] w-[18px]" />}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="font-semibold text-foreground">{transport.title}</p>
                  {transport.lines.map((line) => {
                    const note = extractTextLinks(line);
                    return (
                      <div key={line} className="space-y-1.5">
                        <p className="whitespace-pre-line text-sm leading-6 text-muted-foreground">{note.text}</p>
                        {note.links.map((link) => (
                          <LivretExternalAction key={link} href={link} icon={<ExternalIcon className="h-4 w-4" />}>
                            {transport.key === "shuttles" ? labels.bookShuttle : labels.openLink}
                          </LivretExternalAction>
                        ))}
                      </div>
                    );
                  })}
                  {transport.blocks && transport.blocks.length > 0 ? <LivretAccessBlocks blocks={transport.blocks} openLinkLabel={labels.openLink} /> : null}
                  {transport.schedule ? (
                    <div className="flex items-start gap-2 rounded-xl border border-brand-border bg-brand-surface p-3">
                      <ClockIcon className="mt-0.5 h-4 w-4 text-brand" />
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-brand">{labels.schedule}</p>
                        <p className="whitespace-pre-line text-sm leading-6 text-foreground">{transport.schedule}</p>
                      </div>
                    </div>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </LivretCard>
      ) : null}
    </>
  );
}

export type LivretServicesLabels = {
  categories: Record<LivretServiceCategory, string>;
  openMaps: string;
  website: string;
  call: string;
  empty: string;
};

const roundActionClassName =
  "inline-flex h-10 w-10 items-center justify-center rounded-full border border-brand-border bg-brand-surface text-brand transition hover:border-brand";

/** Services grouped by category (restaurants, accommodation, recovery, other), then the organizer's free-text sections. */
export function LivretServicesPanel({
  services,
  labels,
  showEmpty = true,
}: {
  services: PublicRacebook["services"];
  labels: LivretServicesLabels;
  showEmpty?: boolean;
}) {
  if (services.groups.length === 0 && services.legacySections.length === 0) return showEmpty ? <LivretEmpty>{labels.empty}</LivretEmpty> : null;
  return (
    <>
      {services.groups.map((group) => (
        <LivretCard key={group.category} className="space-y-2">
          <LivretCardTitle icon={<ServiceCategoryIcon category={group.category} className="h-[18px] w-[18px]" />}>{labels.categories[group.category]}</LivretCardTitle>
          <ul className="divide-y divide-border">
            {group.services.map((service) => (
              <li key={service.id} className="flex items-start gap-3 py-3 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-2 font-semibold text-foreground">
                    {service.name}
                    {service.distanceKm !== null ? (
                      <span className="text-xs font-medium tabular-nums text-muted-foreground">{service.distanceKm.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} km</span>
                    ) : null}
                  </p>
                  {service.address ? <p className="text-sm text-muted-foreground">{service.address}</p> : null}
                  {service.description ? <p className="text-sm text-muted-foreground">{service.description}</p> : null}
                </div>
                <div className="flex shrink-0 gap-1.5">
                  {service.directionsUrl ? (
                    <a href={service.directionsUrl} target="_blank" rel="noopener noreferrer" aria-label={`${labels.openMaps} - ${service.name}`} title={labels.openMaps} className={roundActionClassName}><AccessIcon className="h-[18px] w-[18px]" /></a>
                  ) : null}
                  {service.websiteUrl ? (
                    <a href={service.websiteUrl} target="_blank" rel="noopener noreferrer" aria-label={`${labels.website} - ${service.name}`} title={labels.website} className={roundActionClassName}><GlobeIcon className="h-[18px] w-[18px]" /></a>
                  ) : null}
                  {service.phoneUrl ? (
                    <a href={service.phoneUrl} aria-label={`${labels.call} - ${service.name}`} title={labels.call} className={roundActionClassName}><PhoneIcon className="h-[18px] w-[18px]" /></a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </LivretCard>
      ))}
      {services.legacySections.length > 0 ? (
        <LivretCard>
          <dl className="divide-y divide-border">
            {services.legacySections.map((section) => (
              <div key={section.title} className="py-3 first:pt-0 last:pb-0">
                <dt className="font-semibold text-foreground">{section.title}</dt>
                <dd className="mt-0.5 whitespace-pre-line text-sm leading-6 text-muted-foreground">{section.value}</dd>
              </div>
            ))}
          </dl>
        </LivretCard>
      ) : null}
    </>
  );
}

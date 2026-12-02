import type { WebsiteImportQuota } from "./types";

export type WebsiteImportQuotaLine = {
  /** False only when the allowance is known to be used up: the server stays the authority. */
  canLaunch: boolean;
  /** Null when nothing is shown (unknown allowance, or an exempt admin). */
  text: string | null;
};

const dayKey = (date: Date, timeZone: string | undefined) =>
  new Intl.DateTimeFormat("fr-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);

/** When the next analysis frees up, in the viewer's local time ("à 14:05", "demain à 09:12"). */
export const formatWebsiteImportResetTime = (resetsAt: string, now: Date, timeZone?: string) => {
  const reset = new Date(resetsAt);
  if (Number.isNaN(reset.getTime())) return null;
  const time = new Intl.DateTimeFormat("fr-FR", { timeZone, hour: "2-digit", minute: "2-digit" }).format(reset);
  if (dayKey(reset, timeZone) === dayKey(now, timeZone)) return `à ${time}`;
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60_000);
  if (dayKey(reset, timeZone) === dayKey(tomorrow, timeZone)) return `demain à ${time}`;
  const day = new Intl.DateTimeFormat("fr-FR", { timeZone, weekday: "long", day: "numeric", month: "long" }).format(reset);
  return `le ${day} à ${time}`;
};

export const describeWebsiteImportQuota = (
  quota: WebsiteImportQuota | null,
  now: Date = new Date(),
  timeZone?: string
): WebsiteImportQuotaLine => {
  if (!quota || quota.exempt) return { canLaunch: true, text: null };
  if (quota.remaining > 0) {
    const analyses = quota.remaining > 1 ? "analyses" : "analyse";
    return {
      canLaunch: true,
      text: `Il te reste ${quota.remaining} ${analyses} sur ${quota.limit} pour les dernières 24 heures. Une analyse qui échoue n’est pas décomptée.`,
    };
  }
  const reset = quota.resetsAt ? formatWebsiteImportResetTime(quota.resetsAt, now, timeZone) : null;
  return {
    canLaunch: false,
    text: `Tu as utilisé tes ${quota.limit} analyses des dernières 24 heures. La prochaine sera disponible ${reset ?? "d’ici 24 heures"}.`,
  };
};

export const formatWebsiteImportElapsed = (elapsedSeconds: number) => {
  const seconds = Math.max(0, Math.floor(elapsedSeconds));
  if (seconds < 60) return `${seconds} s`;
  return `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, "0")} s`;
};

/**
 * What the dialog says while a discovery runs: the site is fetched first, then every page and
 * document is read in one assisted reading that takes about a minute.
 */
export const describeWebsiteImportWaiting = (
  elapsedSeconds: number,
  sources: { hasPages: boolean; hasDocuments: boolean }
) => {
  const read = sources.hasPages && sources.hasDocuments
    ? "des pages et des documents"
    : sources.hasDocuments
      ? "des documents"
      : "des pages du site";
  const title = elapsedSeconds < 12
    ? sources.hasPages ? "Lecture des pages du site…" : "Préparation des documents…"
    : `Lecture assistée ${read}…`;
  const detail = elapsedSeconds < 90
    ? "Cela prend environ une minute. Garde cette fenêtre ouverte."
    : "C’est plus long que d’habitude, la lecture continue.";
  return { title, detail, elapsed: `Temps écoulé : ${formatWebsiteImportElapsed(elapsedSeconds)}` };
};

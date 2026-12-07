"use client";

import { useEffect, useState } from "react";

import { Button } from "../../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../../components/ui/dialog";
import { Input } from "../../../components/ui/input";
import type { LundiRaceOption } from "../../../lib/lundi-reel/lundi-data";
import { searchRaces } from "../course-du-lundi/lundi-studio-api";
import { describeLundiItem, formatAutomationDay, LUNDI_SERIES_NAME } from "./automation-labels";
import { AUTOMATION_TONE_CLASS, SettingRow } from "./AutomationCard";
import type { LundiAutomationView, LundiItemView, RenderActivityView } from "./publications-api";

export type LundiItemAction = { action: "exclude" | "include" | "unpin" } | { action: "pin"; raceId: string };

// The server refuses a slot in the middle of a step (lease) with a 409.
const isIdle = (item: LundiItemView) =>
  item.status === "planned" || item.status === "failed" || item.status === "generating" || item.status === "skipped";

const parisToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

// Hidden by default: what is done, and what can no longer be acted on. A failed Monday still to come
// stays visible (it has no reel: « Changer de course » plans it again), as does a Monday without a race.
const isFinished = (item: LundiItemView, today: string) =>
  item.status === "scheduled"
  || (item.status === "failed" && item.plannedPublishDate < today)
  || (item.status === "skipped" && (item.plannedPublishDate < today || (item.reason !== "too_late" && item.reason !== "no_candidate")));

/**
 * Paramètres · « La course du lundi »: the series and its own publication switch. A draft of this
 * series is scheduled by itself only when this second switch is on as well as the two general ones.
 */
export function LundiSeriesSettings({ data, generationEnabled, autoPublishEnabled, publishTime, busy, message, onSettings }: {
  data: LundiAutomationView | undefined;
  generationEnabled: boolean;
  autoPublishEnabled: boolean;
  publishTime: string;
  busy: boolean;
  message: string | null;
  onSettings: (patch: { enabled?: boolean; autoPublish?: boolean; confirmAutoPublish?: true }) => void;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{LUNDI_SERIES_NAME}</CardTitle>
        <CardDescription>Chaque lundi, un reel en chapitres sur une course, fait sans GPX. La série réserve le lundi : les reels 3D l’évitent.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-sm">
        {!data ? <p className="text-muted-foreground">Chargement…</p> : (
          <>
            <SettingRow id="lundi-reel-enabled" label="Un reel chaque lundi" checked={data.enabled} disabled={busy} onChange={(next) => onSettings({ enabled: next })}>
              <p className="text-xs text-muted-foreground">
                La course de la semaine qui commence (France d’abord, puis l’événement qui a le plus de formats, raconté par son format le plus long), à défaut une course des semaines suivantes. Jamais deux fois la même édition. Tu peux changer la course d’un lundi dans l’onglet Reels.
              </p>
              {data.enabled && !generationEnabled ? (
                <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">Génération automatique éteinte : les lundis sont planifiés, rien n’est généré.</p>
              ) : null}
            </SettingRow>
            <SettingRow
              id="lundi-reel-auto-publish"
              label="Publier le lundi sans relecture"
              checked={data.autoPublish}
              disabled={busy || !data.enabled}
              onChange={(next) => (next ? setConfirmOpen(true) : onSettings({ autoPublish: false }))}
            >
              <p className="text-xs text-muted-foreground">
                Éteint : le reel arrive en brouillon à relire, même quand la publication automatique générale est allumée (ses mots sur le terrain viennent d’une recherche web). Allumé : le brouillon est programmé le lundi à {publishTime}.
              </p>
              {data.autoPublish && !autoPublishEnabled ? (
                <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">Publication automatique générale éteinte : le brouillon attend ta relecture.</p>
              ) : null}
            </SettingRow>
          </>
        )}
        {message ? <p className="text-red-600 dark:text-red-300">{message}</p> : null}
      </CardContent>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publier la course du lundi sans relecture ?</DialogTitle>
            <DialogDescription>
              Les chiffres du reel viennent du catalogue, mais ses mots sur le terrain viennent d’une recherche web que personne n’aura relue. Le reel sera programmé le lundi à {publishTime} si la publication automatique générale est allumée. Tu pourras toujours annuler une programmation.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setConfirmOpen(false)}>Annuler</Button>
            <Button
              type="button"
              onClick={() => {
                setConfirmOpen(false);
                onSettings({ autoPublish: true, confirmAutoPublish: true });
              }}
            >
              Publier sans relecture
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/** Race picker of one Monday: upcoming formats matching the typed name. */
function LundiRacePicker({ accessToken, slotDay, busy, onPick, onCancel }: {
  accessToken: string;
  slotDay: string;
  busy: boolean;
  onPick: (raceId: string) => void;
  onCancel: () => void;
}) {
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<LundiRaceOption[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (query.trim().length < 2) {
      setOptions([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchRaces(accessToken, query, controller.signal)
        .then((races) => {
          setOptions(races.filter((race) => race.date >= slotDay));
          setError(null);
        })
        .catch((failure: unknown) => {
          if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Recherche de course impossible.");
        });
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [accessToken, query, slotDay]);

  return (
    <div className="mt-2 flex w-full flex-col gap-2 rounded-md border border-border bg-muted/30 p-2">
      <div className="flex items-center gap-2">
        <Input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nom de la course ou de l’événement" aria-label="Chercher une course" className="h-9" />
        <Button type="button" variant="ghost" className="h-9 px-2 text-xs" onClick={onCancel}>Annuler</Button>
      </div>
      {error ? <p className="text-xs text-red-600 dark:text-red-300">{error}</p> : null}
      {options.length ? (
        <ul className="flex max-h-56 flex-col divide-y divide-border overflow-auto rounded-md border border-border bg-card">
          {options.map((race) => (
            <li key={race.id}>
              <button type="button" disabled={busy} onClick={() => onPick(race.id)} className="flex w-full flex-col px-2 py-1.5 text-left hover:bg-muted disabled:opacity-50">
                <span className="truncate text-sm text-foreground">{race.label}</span>
                <span className="text-xs text-muted-foreground">
                  {formatAutomationDay(race.date)} · {Math.round(race.distanceKm)} km{race.hasElevation ? "" : " · sans D+ : reel réduit"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : query.trim().length >= 2 && !error ? <p className="text-xs text-muted-foreground">Aucune course à venir à ce nom à partir de ce lundi.</p> : null}
    </div>
  );
}

/** Reels tab: the next Mondays with their race, « Changer de course », « Exclure » / « Rétablir » and the live render stage. */
export function LundiPlanList({ accessToken, data, generationEnabled, publishTime, busy, message, highlightedItemId, renders, onItemAction, onRefresh }: {
  accessToken: string;
  data: LundiAutomationView | undefined;
  generationEnabled: boolean;
  publishTime: string;
  busy: boolean;
  message: string | null;
  highlightedItemId: string | null;
  renders: Map<string, RenderActivityView>;
  onItemAction: (itemId: string, action: LundiItemAction) => void;
  onRefresh: () => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const items = data?.items ?? [];
  const today = parisToday();
  const visible = showAll ? items : items.filter((item) => !isFinished(item, today));
  // Nothing to show while the series is off and has never run.
  if (data && !data.enabled && items.length === 0) return null;

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <div>
          <CardTitle className="text-base">{LUNDI_SERIES_NAME} · prochains lundis</CardTitle>
          <CardDescription>
            {data && !data.enabled ? "Série éteinte (Paramètres)."
              : !generationEnabled ? "Génération automatique éteinte : rien ne démarre (Paramètres)."
              : data?.autoPublish ? `Chaque reel est programmé le lundi à ${publishTime} si la publication automatique générale est allumée.`
              : "Chaque reel arrive en brouillon à relire : rien n’est publié sans toi."}
          </CardDescription>
        </div>
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" className="h-8 px-2 text-xs" onClick={() => setShowAll((value) => !value)}>{showAll ? "Masquer les terminés" : "Tout afficher"}</Button>
          <Button type="button" variant="outline" className="h-8 px-2 text-xs" disabled={busy} onClick={onRefresh}>Recalculer</Button>
        </div>
      </CardHeader>
      <CardContent className="text-sm">
        {visible.length === 0 ? (
          <p className="text-muted-foreground">Aucun lundi prévu.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
            {visible.map((item) => {
              const status = describeLundiItem(item);
              const render = item.renderJobId ? renders.get(item.renderJobId) : undefined;
              const live = render && render.status === "active" && (item.status === "rendering" || item.status === "generating");
              const excluded = item.status === "skipped" && item.reason === "excluded";
              return (
                <li key={item.id} id={`automation-${item.id}`} className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 ${highlightedItemId === item.id ? "bg-brand/10" : ""}`}>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{item.raceName ?? "Course à choisir"}{item.pinned ? " · choisie à la main" : ""}</p>
                    <p className="text-xs text-muted-foreground">{formatAutomationDay(item.plannedPublishDate)} à {publishTime}</p>
                    <p className={`text-xs ${AUTOMATION_TONE_CLASS[live ? "active" : status.tone]}`}>{live ? render.stage : status.label}</p>
                  </div>
                  {isIdle(item) ? (
                    <div className="flex items-center">
                      <Button type="button" variant="ghost" className="h-8 px-2 text-xs" disabled={busy} onClick={() => setPickingId(pickingId === item.id ? null : item.id)}>Changer de course</Button>
                      {item.pinned ? <Button type="button" variant="ghost" className="h-8 px-2 text-xs" disabled={busy} onClick={() => onItemAction(item.id, { action: "unpin" })}>Choix automatique</Button> : null}
                      {excluded
                        ? <Button type="button" variant="ghost" className="h-8 px-2 text-xs" disabled={busy} onClick={() => onItemAction(item.id, { action: "include" })}>Rétablir</Button>
                        : <Button type="button" variant="ghost" className="h-8 px-2 text-xs" disabled={busy} onClick={() => onItemAction(item.id, { action: "exclude" })}>Exclure</Button>}
                    </div>
                  ) : null}
                  {pickingId === item.id ? (
                    <LundiRacePicker
                      accessToken={accessToken}
                      slotDay={item.plannedPublishDate}
                      busy={busy}
                      onCancel={() => setPickingId(null)}
                      onPick={(raceId) => {
                        setPickingId(null);
                        onItemAction(item.id, { action: "pin", raceId });
                      }}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {message ? <p className="mt-2 text-red-600 dark:text-red-300">{message}</p> : null}
      </CardContent>
    </Card>
  );
}

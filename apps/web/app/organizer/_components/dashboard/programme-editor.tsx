"use client";

import { useState } from "react";

import { Button } from "../../../../components/ui/button";
import type { OrganizerEventDetails } from "../../../../lib/organizer-dashboard-details";
import { TextAreaField, TextField } from "./controls";
import { SelectField } from "./form-kit";

export type ProgrammeItem = OrganizerEventDetails["programme"][number];
type ProgrammeType = ProgrammeItem["type"];

export const PROGRAMME_TYPE_LABELS: Record<ProgrammeType, string> = {
  animation: "Animation",
  concert: "Concert",
  kids_race: "Course enfants",
  briefing: "Briefing",
  village: "Village",
  podium: "Podium",
  other: "Autre",
};

const TYPE_OPTIONS = Object.entries(PROGRAMME_TYPE_LABELS).map(([value, label]) => ({ value, label }));
export const MAX_PROGRAMME_ITEMS = 60;
const MAX_TITLE_LENGTH = 120;

/** Chronological order: undated items last, then date, start time, title. Stable for ties. */
export function sortProgrammeItems(items: ProgrammeItem[]): ProgrammeItem[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const dateA = a.item.date ?? "9999-12-31";
      const dateB = b.item.date ?? "9999-12-31";
      if (dateA !== dateB) return dateA < dateB ? -1 : 1;
      const timeA = a.item.startTime ?? "99:99";
      const timeB = b.item.startTime ?? "99:99";
      if (timeA !== timeB) return timeA < timeB ? -1 : 1;
      return a.index - b.index;
    })
    .map(({ item }) => item);
}

/** Problems that would make the Livret supporter skip the item (it needs a title and a start time). */
export function programmeItemIssues(item: Pick<ProgrammeItem, "title" | "startTime" | "endTime">): string[] {
  const issues: string[] = [];
  if (!item.title.trim()) issues.push("Indique un titre.");
  if (item.title.trim().length > MAX_TITLE_LENGTH) issues.push(`${MAX_TITLE_LENGTH} caractères maximum.`);
  if (!item.startTime) issues.push("Indique l’heure de début.");
  if (item.startTime && item.endTime && item.endTime < item.startTime) issues.push("La fin doit suivre le début.");
  return issues;
}

const newProgrammeItemId = () => `programme-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

const formatDay = (date: string | null) => {
  if (!date) return "Date à préciser";
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" }).format(parsed);
};

const clockLabel = (item: ProgrammeItem) =>
  item.startTime ? `${item.startTime}${item.endTime ? ` – ${item.endTime}` : ""}` : "--:--";

function ItemFields({ item, onChange }: { item: ProgrammeItem; onChange: (next: ProgrammeItem) => void }) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-[1fr_2fr]">
        <div className="space-y-1">
          <span className="text-sm font-medium">Type</span>
          <SelectField aria-label="Type" value={item.type} onValueChange={(type) => onChange({ ...item, type: type as ProgrammeType })} options={TYPE_OPTIONS} />
        </div>
        <TextField label="Titre" value={item.title} invalid={!item.title.trim()} errorMessage="Indique un titre." onChange={(title) => onChange({ ...item, title })} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField label="Date" type="date" value={item.date ?? ""} onChange={(date) => onChange({ ...item, date: date || null })} />
        <TextField label="Début" type="time" value={item.startTime ?? ""} invalid={!item.startTime} errorMessage="Indique l’heure de début." onChange={(startTime) => onChange({ ...item, startTime: startTime || null })} />
        <TextField label="Fin (facultatif)" type="time" value={item.endTime ?? ""} onChange={(endTime) => onChange({ ...item, endTime: endTime || null })} />
      </div>
      <TextField label="Lieu (facultatif)" value={item.location ?? ""} onChange={(location) => onChange({ ...item, location: location || null })} />
      <TextAreaField label="Description (facultatif)" value={item.description ?? ""} onChange={(description) => onChange({ ...item, description: description || null })} />
    </div>
  );
}

/**
 * Edition programme (animations, concerts, children's races, briefing…) shown in the Livret supporter
 * timeline. Stored in the event `organizer_details.programme` and saved with the other event details.
 */
export function ProgrammeEditor({
  items,
  defaultDate,
  onChange,
}: {
  items: ProgrammeItem[];
  defaultDate: string | null;
  onChange: (next: ProgrammeItem[]) => void;
}) {
  const [draft, setDraft] = useState<ProgrammeItem | null>(null);
  const [draftValidationVisible, setDraftValidationVisible] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const sorted = sortProgrammeItems(items);
  const full = items.length >= MAX_PROGRAMME_ITEMS;

  const startDraft = () => {
    const last = sorted.at(-1);
    setDraft({
      id: newProgrammeItemId(),
      type: "animation",
      title: "",
      date: last?.date ?? defaultDate,
      startTime: null,
      endTime: null,
      location: last?.location ?? null,
      description: null,
    });
    setDraftValidationVisible(false);
  };

  const saveDraft = () => {
    if (!draft) return;
    setDraftValidationVisible(true);
    if (programmeItemIssues(draft).length > 0) return;
    onChange([...items, { ...draft, title: draft.title.trim() }]);
    setDraft(null);
  };

  const patch = (id: string, next: ProgrammeItem) => onChange(items.map((item) => (item.id === id ? next : item)));
  const remove = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
    if (openId === id) setOpenId(null);
  };

  let previousDay: string | null | undefined;

  return (
    <section className="space-y-4 rounded-xl border border-border bg-background p-4" aria-labelledby="programme-editor-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p id="programme-editor-title" className="font-semibold">Programme & animations</p>
          <p className="text-sm text-muted-foreground">
            Animations, concerts, courses enfants, briefing… Chaque créneau apparaît dans la timeline du Livret supporter.
          </p>
        </div>
        <Button type="button" variant="outline" disabled={full || Boolean(draft)} onClick={startDraft}>
          + Ajouter un créneau
        </Button>
      </div>

      {draft ? (
        <article className="space-y-3 rounded-xl border border-dashed border-brand-border bg-brand-surface/30 p-4">
          <p className="font-semibold">Nouveau créneau</p>
          <ItemFields item={draft} onChange={setDraft} />
          {draftValidationVisible && programmeItemIssues(draft).length > 0 ? (
            <p className="text-sm text-destructive" role="alert">{programmeItemIssues(draft).join(" ")}</p>
          ) : null}
          <div className="flex gap-2">
            <Button type="button" onClick={saveDraft}>Enregistrer</Button>
            <Button type="button" variant="ghost" onClick={() => setDraft(null)}>Annuler</Button>
          </div>
        </article>
      ) : null}

      {sorted.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          Aucun créneau pour l’instant. Ajoute les temps forts de la journée pour les accompagnants.
        </p>
      ) : (
        <ol className="relative space-y-2 border-l-2 border-brand-border pl-4">
          {sorted.map((item) => {
            const showDay = item.date !== previousDay;
            previousDay = item.date;
            const open = openId === item.id;
            const issues = programmeItemIssues(item);
            return (
              <li key={item.id} className="space-y-2">
                {showDay ? (
                  <p className="-ml-4 pl-4 pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground first-letter:uppercase">
                    {formatDay(item.date)}
                  </p>
                ) : null}
                <div className="relative rounded-xl border border-border bg-background">
                  <span aria-hidden className="absolute -left-[23px] top-4 h-3 w-3 rounded-full border-2 border-background bg-brand" />
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 p-3 text-left"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : item.id)}
                  >
                    <span className="min-w-[5.5rem] font-mono text-sm tabular-nums">{clockLabel(item)}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{PROGRAMME_TYPE_LABELS[item.type]}</span>
                    <span className="flex-1 truncate font-medium">{item.title || "Sans titre"}</span>
                    {issues.length > 0 ? <span className="text-xs text-amber-700 dark:text-amber-300">À compléter</span> : null}
                  </button>
                  {open ? (
                    <div className="space-y-3 border-t border-border p-3">
                      <ItemFields item={item} onChange={(next) => patch(item.id, next)} />
                      {issues.length > 0 ? (
                        <p className="text-sm text-amber-700 dark:text-amber-300">
                          Ce créneau n’apparaîtra pas dans le Livret supporter tant que : {issues.join(" ")}
                        </p>
                      ) : null}
                      <div className="flex justify-end">
                        <Button type="button" variant="ghost" onClick={() => remove(item.id)}>Supprimer ce créneau</Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {full ? <p className="text-xs text-muted-foreground">{MAX_PROGRAMME_ITEMS} créneaux maximum.</p> : null}
    </section>
  );
}

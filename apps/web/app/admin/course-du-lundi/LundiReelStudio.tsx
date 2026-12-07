"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";

import { Button } from "../../../components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { assembleLundiReelContent, applyLundiLines, LUNDI_VOICE_MAX_WORDS } from "../../../lib/lundi-reel/lundi-content";
import type { LundiRaceOption } from "../../../lib/lundi-reel/lundi-data";
import {
  getLundiRenderProblems,
  LUNDI_CHAPTER_IDS,
  LUNDI_CHAPTER_NAMES,
  LUNDI_ELEVATION_LEVELS,
  LUNDI_SNAPSHOT_KIND,
  lundiSnapshotSchema,
  type LundiChapter,
  type LundiChapterId,
  type LundiSnapshot,
  type LundiVoiceClip,
} from "../../../lib/lundi-reel/lundi-snapshot";
import { buildLundiTimeline } from "../../../lib/lundi-reel/lundi-timeline";
import type { LundiResearch } from "../../../lib/lundi-reel/lundi-writer";
import { countWords } from "../../../lib/video-script-prompt";
import { useAdminAccessToken } from "../_components/shell/AdminAccess";
import { useVoicePool } from "../video-generator/useVoicePool";
import { pickPoolVoice } from "../video-generator/voice-pool";
import { LundiPreview } from "./LundiPreview";
import { launchLundiRender, prepareReel, researchTerrain, searchRaces, synthesizeVoice, writeText, type LundiPrepared } from "./lundi-studio-api";

type Step = "prepare" | "research" | "text" | "voice" | "render";
type ReelText = { caption: string; hashtags: string; coverText: string; warnings: string[] };

const EMPTY_TEXT: ReelText = { caption: "", hashtags: "", coverText: "", warnings: [] };
const STEP_LABELS: Record<Step, string> = {
  prepare: "Lecture de la course…",
  research: "Recherche du terrain sur le web…",
  text: "Rédaction du texte…",
  voice: "Génération de la voix…",
  render: "Lancement du rendu…",
};

const formatDate = (day: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

/** The chapters with the words and details of the terrain chapter set, its difficulty kept, in the reel's order. */
const withTerrain = (chapters: LundiChapter[], terrain: { hero: string; details: string[] }): LundiChapter[] => {
  const existing = chapters.find((chapter): chapter is Extract<LundiChapter, { id: "terrain" }> => chapter.id === "terrain");
  const next: LundiChapter = { id: "terrain", voice: existing?.voice ?? "", hero: terrain.hero, details: terrain.details.slice(0, 3), difficulty: existing?.difficulty ?? null };
  const others = chapters.filter((chapter) => chapter.id !== "terrain");
  return [...others, next].sort((left, right) => LUNDI_CHAPTER_IDS.indexOf(left.id) - LUNDI_CHAPTER_IDS.indexOf(right.id));
};

const textareaClass = "min-h-[4.5rem] w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring";

/** « La course du lundi » (`/admin/content/course-du-lundi`): one race, a few chapters, a reel without a GPX. */
export function LundiReelStudio() {
  const accessToken = useAdminAccessToken();
  const pool = useVoicePool(accessToken, true);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<LundiRaceOption[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [prepared, setPrepared] = useState<LundiPrepared | null>(null);
  const [chapters, setChapters] = useState<LundiChapter[]>([]);
  const [research, setResearch] = useState<LundiResearch | null>(null);
  const [text, setText] = useState<ReelText>(EMPTY_TEXT);
  const [clips, setClips] = useState<LundiVoiceClip[]>([]);
  const [voice, setVoice] = useState<{ voiceId: string | null; name: string | null } | null>(null);
  const [busy, setBusy] = useState<Step | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [renderJobId, setRenderJobId] = useState<string | null>(null);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) {
      setOptions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchRaces(accessToken, term, controller.signal)
        .then((races) => {
          setOptions(races);
          setSearchError(null);
        })
        .catch((cause: unknown) => {
          if (!controller.signal.aborted) setSearchError(cause instanceof Error ? cause.message : "Recherche impossible.");
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [accessToken, query]);

  const snapshotResult = useMemo(() => {
    if (!prepared) return null;
    return lundiSnapshotSchema.safeParse({ kind: LUNDI_SNAPSHOT_KIND, version: 1, raceId: prepared.race.raceId, raceLabel: prepared.raceLabel, chapters, voiceClips: clips });
  }, [chapters, clips, prepared]);
  const snapshot: LundiSnapshot | null = snapshotResult?.success ? snapshotResult.data : null;
  const [lastValid, setLastValid] = useState<LundiSnapshot | null>(null);
  useEffect(() => {
    if (snapshot) setLastValid(snapshot);
  }, [snapshot]);
  const renderProblems = snapshot ? getLundiRenderProblems(snapshot) : [];
  const totalSeconds = snapshot ? buildLundiTimeline(snapshot).totalMs / 1_000 : 0;

  const run = async <T,>(step: Step, task: () => Promise<T>): Promise<T | null> => {
    setBusy(step);
    setError(null);
    try {
      return await task();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Une étape a échoué.");
      return null;
    } finally {
      setBusy(null);
    }
  };

  const selectRace = async (raceId: string) => {
    setOptions([]);
    setQuery("");
    setResearch(null);
    setText(EMPTY_TEXT);
    setClips([]);
    setRenderJobId(null);
    setLastValid(null);
    const result = await run("prepare", () => prepareReel(accessToken, raceId));
    setPrepared(result);
    setChapters(result?.chapters ?? []);
  };

  const doResearch = async (current: LundiChapter[]) => {
    if (!prepared) return null;
    const found = await run("research", () => researchTerrain(accessToken, prepared.race.raceId));
    if (!found) return null;
    setResearch(found);
    // Without research words the title the catalogue gave (the difficulty level) stays.
    const existing = current.find((chapter) => chapter.id === "terrain");
    const hero = found.hero ?? (existing?.id === "terrain" ? existing.hero : null);
    const next = hero ? withTerrain(current, { hero, details: found.details }) : current;
    setChapters(next);
    return { chapters: next, facts: found.facts };
  };

  const doText = async (current: LundiChapter[], facts: string[]) => {
    if (!prepared) return null;
    const written = await run("text", () => writeText(accessToken, { raceId: prepared.race.raceId, chapters: current, terrainFacts: facts }));
    if (!written) return null;
    const next = applyLundiLines(current, written.lines);
    setChapters(next);
    setText({ caption: written.caption, hashtags: written.hashtags.join(" "), coverText: written.coverText, warnings: written.problems });
    return next;
  };

  const doVoice = async (current: LundiChapter[]) => {
    const active = pool.voices.filter((candidate) => candidate.active);
    const picked = voice ?? (() => {
      const drawn = pickPoolVoice(active, null);
      return { voiceId: drawn?.voiceId ?? null, name: drawn?.name ?? null };
    })();
    const generated = await run("voice", () => synthesizeVoice(accessToken, picked.voiceId, current));
    if (!generated) return null;
    setVoice(picked);
    setClips(generated);
    return generated;
  };

  /** Research (when the reel has no terrain yet), text, then voice: everything the preview needs. */
  const prepareEverything = async () => {
    let current = chapters;
    let facts = research?.facts ?? [];
    if (!research) {
      const found = await doResearch(current);
      if (found) {
        current = found.chapters;
        facts = found.facts;
      }
    }
    const written = await doText(current, facts);
    if (written) await doVoice(written);
  };

  const launch = async () => {
    if (!snapshot || !prepared) return;
    const content = assembleLundiReelContent(snapshot, { caption: text.caption, hashtags: text.hashtags.split(/[\s,#]+/).filter(Boolean), coverText: text.coverText });
    const launched = await run("render", () => launchLundiRender({ accessToken, snapshot, title: `La course du lundi · ${prepared.race.shortName}`, content }));
    if (launched) setRenderJobId(launched.jobId);
  };

  const patchChapter = (id: LundiChapterId, patch: Record<string, unknown>) =>
    setChapters((current) => current.map((chapter) => (chapter.id === id ? ({ ...chapter, ...patch } as LundiChapter) : chapter)));
  const removeChapter = (id: LundiChapterId) => setChapters((current) => current.filter((chapter) => chapter.id !== id));

  const field = (chapter: LundiChapter, key: string, label: string, value: string, max: number) => (
    <div className="space-y-1" key={key}>
      <Label htmlFor={`lundi-${chapter.id}-${key}`} className="text-xs text-muted-foreground">{label}</Label>
      <Input id={`lundi-${chapter.id}-${key}`} value={value} maxLength={max} onChange={(event) => patchChapter(chapter.id, { [key]: event.target.value })} />
    </div>
  );

  const screenFields = (chapter: LundiChapter) => {
    switch (chapter.id) {
      case "hook": return [
        field(chapter, "name", "Nom sur le dossard", chapter.name, 28),
        <div className="space-y-1" key="weekNumber">
          <Label htmlFor="lundi-hook-week" className="text-xs text-muted-foreground">Numéro du dossard (semaine)</Label>
          <Input id="lundi-hook-week" type="number" min={1} max={53} value={chapter.weekNumber} onChange={(event) => patchChapter("hook", { weekNumber: Math.min(53, Math.max(1, Number(event.target.value) || 1)) })} />
        </div>,
      ];
      case "where": return [field(chapter, "name", "Nom", chapter.name, 60), field(chapter, "distance", "Distance (km)", chapter.distance, 8), field(chapter, "plate", "Panneau", chapter.plate, 44)];
      case "weather": return [field(chapter, "temperature", "Température", chapter.temperature, 8), field(chapter, "caption", "Légende", chapter.caption, 36), field(chapter, "verdict", "Verdict", chapter.verdict, 28)];
      case "elevation": return [
        field(chapter, "gain", "D+ (m)", chapter.gain, 8),
        field(chapter, "support", "Ligne d’appui", chapter.support, 36),
        <div className="space-y-1" key="level">
          <Label htmlFor="lundi-elevation-level" className="text-xs text-muted-foreground">Niveau de la jauge</Label>
          <select id="lundi-elevation-level" className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground" value={chapter.level} onChange={(event) => patchChapter("elevation", { level: Number(event.target.value) })}>
            {LUNDI_ELEVATION_LEVELS.map((level, index) => <option key={level} value={index}>{level}</option>)}
          </select>
        </div>,
      ];
      case "terrain": return [
        field(chapter, "hero", "Mots à l’écran", chapter.hero, 32),
        ...[0, 1, 2].map((index) => (
          <div className="space-y-1" key={`detail-${index}`}>
            <Label htmlFor={`lundi-terrain-detail-${index}`} className="text-xs text-muted-foreground">Détail {index + 1} (facultatif)</Label>
            <Input
              id={`lundi-terrain-detail-${index}`}
              value={chapter.details[index] ?? ""}
              maxLength={26}
              disabled={index > chapter.details.length}
              onChange={(event) => {
                const details = [...chapter.details];
                details[index] = event.target.value;
                patchChapter("terrain", { details: details.filter((detail) => detail.trim()) });
              }}
            />
          </div>
        )),
        ...(chapter.difficulty ? [
          <div className="space-y-1" key="difficulty">
            <Label htmlFor="lundi-terrain-difficulty" className="text-xs text-muted-foreground">Difficulté (catalogue)</Label>
            <Input id="lundi-terrain-difficulty" value={chapter.difficulty.label} maxLength={40} onChange={(event) => patchChapter("terrain", { difficulty: { level: chapter.difficulty?.level ?? 0, label: event.target.value } })} />
          </div>,
        ] : []),
      ];
      case "time": return [
        field(chapter, "hero", "Temps du coureur régulier", chapter.hero, 8),
        field(chapter, "fast", "Le plus rapide", chapter.fast, 8),
        field(chapter, "slow", "Le plus lent", chapter.slow, 8),
        field(chapter, "support", "Invitation sous la jauge", chapter.support, 44),
      ];
      case "finish": return [];
    }
  };

  const hasTerrain = chapters.some((chapter) => chapter.id === "terrain");
  const working = busy !== null;

  return (
    <div className="flex w-full flex-col gap-4">
      <header>
        <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em] text-foreground">La course du lundi</h1>
        <p className="text-sm text-muted-foreground">Un reel court, en chapitres, sans tracé GPX : où et quand, météo, dénivelé, terrain, temps estimé.</p>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card>
            <CardHeader><CardTitle className="text-base">1 · Course</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="lundi-race-search">Chercher une course à venir</Label>
                <Input id="lundi-race-search" value={query} placeholder="Nom de la course ou de l’événement" onChange={(event) => setQuery(event.target.value)} autoComplete="off" />
              </div>
              {searchError ? <p className="text-sm text-red-700">{searchError}</p> : null}
              {options.length ? (
                <ul className="max-h-72 divide-y divide-border overflow-auto rounded-md border border-border">
                  {options.map((option) => (
                    <li key={option.id}>
                      <button type="button" disabled={working} onClick={() => void selectRace(option.id)} className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted disabled:opacity-60">
                        <span className="min-w-0 truncate text-foreground">{option.label}</span>
                        <span className="flex-none text-xs tabular-nums text-muted-foreground">{formatDate(option.date)} · {Math.round(option.distanceKm)} km{option.hasElevation ? "" : " · sans D+"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {prepared ? (
                <div className="rounded-md border border-border bg-muted/30 p-3 text-sm">
                  <p className="font-semibold text-foreground">{prepared.race.eventName} · {prepared.race.raceName}</p>
                  <p className="text-muted-foreground">{formatDate(prepared.race.raceDate)}{prepared.race.place ? ` · ${prepared.race.place}` : ""}</p>
                  {prepared.notes.map((note) => <p key={note} className="mt-1 text-amber-800">{note}</p>)}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {prepared ? (
            <Card>
              <CardHeader><CardTitle className="text-base">2 · Préparer</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" disabled={working} onClick={() => void prepareEverything()}>Tout préparer</Button>
                  <Button type="button" variant="outline" disabled={working} onClick={() => void doResearch(chapters)}>Recherche terrain</Button>
                  <Button type="button" variant="outline" disabled={working} onClick={() => void doText(chapters, research?.facts ?? [])}>Rédiger le texte</Button>
                  <Button type="button" variant="outline" disabled={working || !chapters.some((chapter) => chapter.voice.trim())} onClick={() => void doVoice(chapters)}>Générer la voix</Button>
                </div>
                <p className="text-xs text-muted-foreground">« Tout préparer » enchaîne la recherche du terrain, le texte et la voix. Rien n’est envoyé au rendu avant ton accord.</p>
                {busy ? <p className="text-sm text-foreground" aria-live="polite">{STEP_LABELS[busy]}</p> : null}
                {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : null}
                {voice?.name ? <p className="text-xs text-muted-foreground">Voix : {voice.name}</p> : null}
                {research ? (
                  <div className="rounded-md border border-border p-3 text-sm">
                    <p className="font-semibold text-foreground">Recherche du terrain</p>
                    {research.hero || research.details.length ? null : <p className="text-amber-800">Rien de fiable trouvé sur le terrain : le chapitre garde la difficulté du catalogue, complète-le à la main si tu veux.</p>}
                    {research.facts.length ? <ul className="mt-1 list-disc pl-5 text-muted-foreground">{research.facts.map((fact) => <li key={fact}>{fact}</li>)}</ul> : null}
                    {research.sources.length ? (
                      <ul className="mt-2 space-y-0.5 text-xs">
                        {research.sources.map((source) => (
                          <li key={source.url} className="truncate"><a href={source.url} target="_blank" rel="noreferrer" className="underline">{source.title}</a></li>
                        ))}
                      </ul>
                    ) : null}
                    <p className="mt-2 text-xs text-muted-foreground">Vérifie ces mots avant de lancer le rendu : ils viennent du web, pas du catalogue.</p>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          {prepared ? (
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle className="text-base">3 · Chapitres</CardTitle>
                {hasTerrain ? null : <Button type="button" variant="outline" disabled={working} onClick={() => setChapters((current) => withTerrain(current, { hero: "À écrire.", details: [] }))}>Ajouter le terrain</Button>}
              </CardHeader>
              <CardContent className="space-y-4">
                {chapters.map((chapter) => {
                  const words = countWords(chapter.voice);
                  const max = LUNDI_VOICE_MAX_WORDS[chapter.id];
                  const removable = chapter.id !== "hook" && chapter.id !== "where" && chapter.id !== "finish";
                  return (
                    <section key={chapter.id} className="rounded-md border border-border p-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-foreground">{LUNDI_CHAPTER_NAMES[chapter.id]}</h3>
                        {removable ? <Button type="button" variant="ghost" disabled={working} onClick={() => removeChapter(chapter.id)}>Retirer</Button> : null}
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{screenFields(chapter)}</div>
                      <div className="mt-3 space-y-1">
                        <Label htmlFor={`lundi-${chapter.id}-voice`} className="text-xs text-muted-foreground">Voix ({words} mots, {max} conseillés au plus)</Label>
                        <textarea id={`lundi-${chapter.id}-voice`} className={textareaClass} value={chapter.voice} maxLength={400} onChange={(event) => patchChapter(chapter.id, { voice: event.target.value })} />
                      </div>
                    </section>
                  );
                })}
                {snapshotResult && !snapshotResult.success ? <p className="text-sm text-red-700">Champ à corriger : {snapshotResult.error.issues[0]?.path.join(" › ")} ({snapshotResult.error.issues[0]?.message}).</p> : null}
              </CardContent>
            </Card>
          ) : null}

          {prepared ? (
            <Card>
              <CardHeader><CardTitle className="text-base">4 · Publication et rendu</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="lundi-caption">Description Instagram</Label>
                  <textarea id="lundi-caption" className={`${textareaClass} min-h-[9rem]`} value={text.caption} maxLength={2200} onChange={(event) => setText((current) => ({ ...current, caption: event.target.value }))} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="lundi-hashtags">Hashtags (5 au plus)</Label>
                    <Input id="lundi-hashtags" value={text.hashtags} onChange={(event) => setText((current) => ({ ...current, hashtags: event.target.value }))} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="lundi-cover">Texte de couverture</Label>
                    <Input id="lundi-cover" value={text.coverText} maxLength={200} onChange={(event) => setText((current) => ({ ...current, coverText: event.target.value }))} />
                  </div>
                </div>
                {text.warnings.length ? <ul className="list-disc pl-5 text-sm text-amber-800">{text.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul> : null}
                {renderProblems.length ? <ul className="list-disc pl-5 text-sm text-muted-foreground">{renderProblems.map((problem) => <li key={problem}>{problem}</li>)}</ul> : null}
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" disabled={working || !snapshot || renderProblems.length > 0 || !text.caption.trim()} onClick={() => void launch()}>Lancer le rendu</Button>
                  {snapshot ? <span className="text-xs text-muted-foreground">Durée : {totalSeconds.toFixed(1).replace(".", ",")} s</span> : null}
                </div>
                {renderJobId ? (
                  <p className="text-sm text-foreground" aria-live="polite">
                    Rendu lancé. Suis-le dans <Link className="underline" href={`/admin/content/renders?rendu=${renderJobId}`}>la file des rendus</Link> ; le brouillon Instagram apparaîtra dans <Link className="underline" href="/admin/content/posts">Publications</Link> à la fin.
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">Ce rendu compte comme un reel de cette course : le reel de survol automatique de la même course sera sauté pendant 180 jours.</p>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <aside className="xl:sticky xl:top-4 xl:self-start">
          {lastValid ? <LundiPreview snapshot={snapshot ?? lastValid} /> : (
            <div className="flex h-[576px] w-[324px] items-center justify-center rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              {busy === "prepare" ? STEP_LABELS.prepare : "Choisis une course pour voir l’aperçu du reel."}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

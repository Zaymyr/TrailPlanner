"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { Button } from "../../../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "../../../components/ui/dialog";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";

const outcomeSchema = z.enum(["linked", "linked_without_distance"]);
export type LinkOutcome = z.infer<typeof outcomeSchema>;

const eventsSchema = z.object({
  events: z.array(z.object({
    id: z.string(),
    name: z.string(),
    location: z.string().nullable(),
    date: z.string().nullable(),
    distancesKm: z.array(z.number()),
  })),
});

const formatDate = (value: string) => new Intl.DateTimeFormat("fr-FR").format(new Date(`${value}T12:00:00`));

/** Turns the race a runner typed in "Ma saison" into a race of the catalog. */
export function AdminRaceRequestLinkDialog({ accessToken, request, onClose, onLinked }: {
  accessToken: string | null;
  request: { id: number; raceName: string; location: string; requestedDate: string };
  onClose: () => void;
  onLinked: (outcome: LinkOutcome) => void;
}) {
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["admin", "race-request-link", accessToken, request.id, search],
    enabled: Boolean(accessToken),
    queryFn: async () => {
      const params = new URLSearchParams({ requestId: String(request.id), search });
      const response = await fetch(`/api/admin/race-requests/link?${params.toString()}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message ?? "Impossible de chercher dans le catalogue.");
      return eventsSchema.parse(payload).events;
    },
  });

  const link = async (eventId: string) => {
    setLinkingId(eventId);
    setError(null);
    try {
      const response = await fetch("/api/admin/race-requests/link", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: request.id, eventId }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message ?? "Impossible de relier la course.");
      onLinked(outcomeSchema.parse(payload?.outcome));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Impossible de relier la course.");
      setLinkingId(null);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !linkingId && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Relier « {request.raceName} »</DialogTitle>
          <DialogDescription>
            {request.location}, {formatDate(request.requestedDate)}. Le dossard du coureur garde son inscription et son objectif.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-1"
          onSubmit={(event) => { event.preventDefault(); setSearch(draft.trim()); }}
        >
          <Label htmlFor="race-request-link-search">Chercher une autre course</Label>
          <div className="flex gap-2">
            <Input id="race-request-link-search" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Nom de la course" />
            <Button type="submit" variant="outline">Chercher</Button>
          </div>
        </form>
        {error ? <p role="alert" className="text-sm text-red-600">{error}</p> : null}
        {query.isLoading ? <p className="text-sm text-muted-foreground">Recherche…</p> : null}
        {query.error ? <p role="alert" className="text-sm text-red-600">{query.error instanceof Error ? query.error.message : "Erreur"}</p> : null}
        {query.data?.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune course visible du catalogue ne correspond. Ajoute-la d’abord, puis reviens ici.</p>
        ) : null}
        <ul className="max-h-80 space-y-2 overflow-y-auto">
          {(query.data ?? []).map((event) => (
            <li key={event.id} className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
              <div>
                <div className="text-sm font-semibold">{event.name}</div>
                <div className="text-xs text-muted-foreground">
                  {[event.location, event.date ? formatDate(event.date) : null, event.distancesKm.map((distance) => `${distance} km`).join(", ")]
                    .filter(Boolean).join(" · ")}
                </div>
              </div>
              <Button type="button" className="h-8 px-2 text-xs" disabled={linkingId !== null} onClick={() => void link(event.id)}>
                {linkingId === event.id ? "En cours…" : "Relier"}
              </Button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

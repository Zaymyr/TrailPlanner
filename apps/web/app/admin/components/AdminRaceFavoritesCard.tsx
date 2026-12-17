"use client";

import { useQuery } from "@tanstack/react-query";

import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import { adminRaceFavoritesResponseSchema } from "../../../lib/admin-race-favorites";

const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Paris" });
const formatDate = (value: string | null) => (value ? dateFormat.format(new Date(`${value.slice(0, 10)}T12:00:00Z`)) : "—");

/** « Top courses en favoris »: which events runners follow (Supabase, not PostHog). */
export default function AdminRaceFavoritesCard({ accessToken }: { accessToken: string | null | undefined }) {
  const query = useQuery({
    queryKey: ["admin-race-favorites"],
    enabled: Boolean(accessToken),
    queryFn: async () => {
      const response = await fetch("/api/admin/race-favorites", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
      if (!response.ok) throw new Error("Les favoris n’ont pas pu être chargés.");
      return adminRaceFavoritesResponseSchema.parse(await response.json());
    },
  });
  const data = query.data;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Top courses en favoris</CardTitle>
        {data ? (
          <p className="text-sm text-muted-foreground">
            {data.totals.favorites} favoris · {data.totals.users} coureurs · {data.totals.events} courses · {data.totals.recentFavorites} ajoutés sur {data.recentDays} jours
          </p>
        ) : null}
      </CardHeader>
      <CardContent>
        {query.isLoading ? <p className="text-sm text-muted-foreground">Chargement…</p> : null}
        {query.isError ? <p className="text-sm text-destructive">Les favoris n’ont pas pu être chargés.</p> : null}
        {data && data.top.length === 0 ? <p className="text-sm text-muted-foreground">Aucun favori pour l’instant.</p> : null}
        {data && data.top.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Course</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Favoris</TableHead>
                <TableHead className="text-right">{data.recentDays} derniers jours</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.top.map((entry) => (
                <TableRow key={entry.eventId}>
                  <TableCell className="font-medium">{entry.name}</TableCell>
                  <TableCell>{formatDate(entry.raceDate)}</TableCell>
                  <TableCell className="text-right">{entry.favorites}</TableCell>
                  <TableCell className="text-right">{entry.recentFavorites || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </CardContent>
    </Card>
  );
}

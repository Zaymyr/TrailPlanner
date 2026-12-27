import type { PublicRaceAidStation, PublicRaceAidStationSummary } from "../../../lib/public-race-detail";
import { buildAidStationTimelineEntries, formatCutoffClock, type AidStationTimelineEntry } from "./catalog-display";

const dotColor: Record<AidStationTimelineEntry["kind"], string> = {
  start: "border-emerald-600 bg-emerald-600",
  finish: "border-rose-800 bg-rose-800",
  station: "border-amber-500 bg-amber-500",
};

const formatKm = (value: number) => `${value.toLocaleString("fr-FR")} km`;

function StationDetails({
  station,
  stationDetails,
}: {
  station: PublicRaceAidStationSummary;
  stationDetails: PublicRaceAidStation | undefined;
}) {
  return (
    <div className="mt-1 space-y-1.5">
      <div className="flex flex-wrap gap-1.5">
        {station.waterAvailable ? <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800">Eau</span> : null}
        {station.solidAvailable ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">Solide</span> : null}
        {stationDetails?.assistanceAllowed ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800">Assistance</span> : null}
        {stationDetails?.dropBagAvailable ? <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs font-semibold text-violet-800">Sac d’allègement</span> : null}
      </div>
      {stationDetails ? (
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {stationDetails.altitudeM !== null ? <div><dt className="inline font-semibold">Altitude :</dt> <dd className="inline">{Math.round(stationDetails.altitudeM)} m</dd></div> : null}
          {stationDetails.cumulativeElevationGainM !== null ? <div><dt className="inline font-semibold">D+ cumulé :</dt> <dd className="inline">{Math.round(stationDetails.cumulativeElevationGainM)} m</dd></div> : null}
          {stationDetails.cumulativeElevationLossM !== null ? <div><dt className="inline font-semibold">D- cumulé :</dt> <dd className="inline">{Math.round(stationDetails.cumulativeElevationLossM)} m</dd></div> : null}
        </dl>
      ) : null}
      {stationDetails?.note ? <p className="text-sm italic text-muted-foreground">{stationDetails.note}</p> : null}
    </div>
  );
}

export function RaceAidStationsTimeline({
  aidStations,
  aidStationDetails,
  totalDistanceKm,
  startTime,
  finishCutoff,
}: {
  aidStations: PublicRaceAidStationSummary[];
  aidStationDetails: PublicRaceAidStation[] | null;
  totalDistanceKm: number | null;
  startTime: string | null;
  /** Finish cutoff with its day, as shown in the hero. */
  finishCutoff: string | null;
}) {
  const detailsById = new Map((aidStationDetails ?? []).map((station) => [station.id, station]));
  // Organizer rows that already are the start or the finish are merged into that endpoint.
  const entries = buildAidStationTimelineEntries(aidStations, totalDistanceKm);

  return (
    <ol className="rounded-2xl border border-border bg-card p-4">
      {entries.map((entry, index) => {
        const isLast = index === entries.length - 1;

        const name = entry.kind === "start" ? "Départ" : entry.kind === "finish" ? "Arrivée" : entry.station.name;
        const distanceKm = entry.kind === "start" ? 0 : entry.kind === "finish" ? entry.distanceKm : entry.station.distanceKm;
        const station = entry.station;
        const stationDetails = station ? detailsById.get(station.id) : undefined;
        const stationCutoff = formatCutoffClock(stationDetails?.cutoffTime, stationDetails?.cutoffDayOffset);
        const clock = entry.kind === "start" ? startTime : entry.kind === "finish" ? finishCutoff ?? stationCutoff : stationCutoff;

        return (
          <li key={station ? station.id : entry.kind} className="flex gap-4">
            <div className="flex flex-col items-center">
              <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full border-2 ${dotColor[entry.kind]}`} aria-hidden="true" />
              {!isLast ? <span className="w-0.5 flex-1 bg-border" aria-hidden="true" /> : null}
            </div>
            <div className={`min-w-0 flex-1 ${isLast ? "pb-0" : "pb-3"}`}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 font-semibold text-foreground">
                  {name}
                  {distanceKm !== null ? <span className="whitespace-nowrap font-normal text-muted-foreground"> — {formatKm(distanceKm)}</span> : null}
                </p>
                {clock ? (
                  <p className="shrink-0 text-right font-bold tabular-nums text-foreground">
                    {entry.kind === "start" ? null : <span className="text-xs font-normal text-muted-foreground">avant </span>}
                    {clock}
                  </p>
                ) : null}
              </div>
              {station ? <StationDetails station={station} stationDetails={stationDetails} /> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

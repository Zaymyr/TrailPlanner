import {
  isExplicitFinishName,
  normalizeSimpleClock,
  parseOrganizerCutoff,
  resolveOfficialCutoffSchedule,
  toRaceDayClock,
} from "@trailplanner/shared";

import { readFinishCutoffDay } from "./finish-cutoff-day";
import type { PublicRaceDetail } from "./public-race-detail";
import type { RaceCutoffs } from "./race-cutoffs-contract";

/** A last aid station this close to the published distance is the finish. */
const FINISH_TOLERANCE_KM = 0.2;

const toClock = (minuteOfDay: number) =>
  `${String(Math.floor(minuteOfDay / 60)).padStart(2, "0")}:${String(minuteOfDay % 60).padStart(2, "0")}`;

/**
 * Start and cutoffs the course page already publishes. They are free text (« avant 14h00 »,
 * « 2h le dimanche matin »): one without a readable clock is left out, and the day is given only
 * when the organizer chose it, wrote a date or, for the finish, a maximum time (« 66 h max »).
 */
export function readPublishedCutoffs(
  race: Pick<PublicRaceDetail, "date" | "distanceKm" | "aidStationDetails" | "practical">,
): RaceCutoffs {
  const { schedule } = race.practical;
  const startTime = normalizeSimpleClock(schedule.startTime);
  const { distanceKm } = race;
  if (distanceKm === null) return { startTime, cutoffs: [] };

  const readCutoff = (name: string | null, km: number, text: string | null, organizerDay: number | null | undefined) => {
    const parsed = parseOrganizerCutoff(text);
    if (!parsed) return [];
    // A race cached by an earlier version has no organizer day.
    const hasDay = typeof organizerDay === "number" || parsed.date !== null;
    const limitMinutes = hasDay
      ? resolveOfficialCutoffSchedule(startTime, race.date?.slice(0, 10), [
          { id: "cutoff", km, cutoff: text, dayOffset: organizerDay },
        ]).cutoff
      : undefined;
    return [{
      name,
      distanceKm: km,
      time: toClock(parsed.minuteOfDay),
      dayOffset: limitMinutes === undefined ? null : toRaceDayClock(startTime, null, limitMinutes)?.dayOffset ?? null,
    }];
  };

  const stations = [...(race.aidStationDetails ?? [])].sort((left, right) => left.distanceKm - right.distanceKm);
  const isFinish = (station: (typeof stations)[number]) =>
    isExplicitFinishName(station.name) || station.distanceKm >= distanceKm - FINISH_TOLERANCE_KM;
  const finishStation = stations.filter(isFinish).at(-1);
  const finishText = schedule.finishCutoffTime ?? finishStation?.cutoffTime ?? null;
  const finishDay = schedule.finishCutoffDayOffset
    ?? finishStation?.cutoffDayOffset
    ?? readFinishCutoffDay(startTime, finishText, schedule.cutoffNote);

  return {
    startTime,
    cutoffs: [
      ...stations
        .filter((station) => !isFinish(station) && station.distanceKm > 0)
        .flatMap((station) => readCutoff(station.name, station.distanceKm, station.cutoffTime, station.cutoffDayOffset)),
      ...readCutoff(null, distanceKm, finishText, finishDay),
    ],
  };
}

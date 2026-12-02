import { useMemo } from 'react';

import {
  buildCourseWeatherPassageLines,
  courseWeatherPassageSkyLine,
  selectCourseWeatherDisplay,
  type CourseWeatherPassageLine,
} from '../../lib/courseWeather';
import { useI18n } from '../../lib/i18n';
import { buildPlanStationPassageLabels } from '../../lib/planStationPassages';
import type { PlanSummary } from '../../lib/planSummary';
import { CourseWeatherPlanNote } from '../course-weather/CourseWeatherPassage';
import { useCourseWeather } from '../course-weather/useCourseWeather';
import type { PlanStationPassages } from '../plan-form/AidStationsSectionV3';
import { usePlanDeparture } from './usePlanDeparture';

/**
 * Planned passages of the plan's Ravitos cards: the same passage times as the recap (the runner's
 * departure from `usePlanDeparture` plus the summary's elapsed minutes) and, for a plan linked to a
 * catalog race with a forecast, the weather at each passage. Display-only: nothing here feeds
 * pacing or nutrition. Without a known departure the cards show elapsed times and no weather.
 */
export function usePlanStationPassages({
  planId,
  catalogRaceId,
  summary,
  stations,
}: {
  planId: string | null | undefined;
  catalogRaceId: string | null | undefined;
  /** Live summary of the plan being edited; no passages without it. */
  summary: PlanSummary | null | undefined;
  /** The form's aid stations, in the order of the Ravitos cards. */
  stations: readonly { distanceKm: number }[];
}): PlanStationPassages | null {
  const { t } = useI18n();
  const departure = usePlanDeparture(planId);
  const courseWeather = useCourseWeather(catalogRaceId ?? null);
  const knownDepartureMs = departure.departureReady && departure.departureKnown ? departure.departureTime.getTime() : null;
  const checkpoints = summary?.checkpoints;

  return useMemo(() => {
    if (!checkpoints) return null;
    const knownDeparture = knownDepartureMs === null ? null : new Date(knownDepartureMs);
    const labels = buildPlanStationPassageLabels(checkpoints, stations, knownDeparture);
    if (labels.size === 0) return null;

    const display = selectCourseWeatherDisplay(courseWeather.entry);
    const forecast = display.kind === 'forecast' ? display.forecast : null;
    const lines = forecast && knownDeparture
      ? buildCourseWeatherPassageLines(forecast, checkpoints, knownDeparture)
      : new Map<number, CourseWeatherPassageLine>();
    const hasWeather = [...lines.values()].some((line) => line.hour !== null);
    const byIndex = new Map(
      [...labels].map(([index, timeLabel]) => [index, { timeLabel, weather: courseWeatherPassageSkyLine(lines.get(index)) }]),
    );
    // Weather needs a real departure: no forecast status at all while only elapsed times are known.
    const showWeather = display.kind === 'too_early' || (display.kind === 'forecast' && knownDeparture !== null);
    return {
      byIndex,
      weather: showWeather ? {
        timeZone: forecast?.timeZone ?? 'UTC',
        showBands: hasWeather,
        emptyLabel: t.courseWeather.outOfForecast,
        note: <CourseWeatherPlanNote display={display} hasPassageWeather={hasWeather} stale={courseWeather.stale} />,
      } : null,
    };
  }, [checkpoints, courseWeather.entry, courseWeather.stale, knownDepartureMs, stations, t.courseWeather.outOfForecast]);
}

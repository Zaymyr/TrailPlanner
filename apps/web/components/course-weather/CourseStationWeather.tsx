"use client";

import React, { createContext, useContext, useMemo, type ReactNode } from "react";

import { useCourseWeather } from "../../lib/course-weather-client";
import { courseWeatherCopy, type CourseWeatherLocale, type WeatherGlyphKind } from "./copy";
import { CourseWeatherGlyph } from "./CourseWeatherGlyph";
import {
  buildRaceDayStationLines,
  formatFetchedAt,
  formatLocalDay,
  selectCourseWeatherView,
  startEstimateNote,
  type CourseWeatherStationInput,
  type CourseWeatherStationLine,
  type CourseWeatherViewState,
} from "./course-weather-model";

/**
 * Weather inside each ravito row of the web Livret coureur, as in the app: a tinted band per row
 * (Départ, ravitos, Arrivée) over the hours the field is expected there, a status line above the
 * list and the forecast date with the MET Norway attribution below it. Display-only, fetched after
 * hydration from `/api/race-weather`, so the ISR page output is unchanged.
 */
type StationWeather = {
  state: CourseWeatherViewState;
  lines: Record<string, CourseWeatherStationLine>;
  locale: CourseWeatherLocale;
};

const StationWeatherContext = createContext<StationWeather | null>(null);

export function CourseStationWeatherProvider({
  raceId,
  raceDate,
  stations,
  locale = "fr",
  children,
}: {
  raceId: string;
  /** Race day (`YYYY-MM-DD`); past races never call the endpoint. */
  raceDate: string | null | undefined;
  stations: CourseWeatherStationInput[];
  locale?: CourseWeatherLocale;
  children: ReactNode;
}) {
  const isUpcoming = useMemo(() => {
    if (!raceDate) return false;
    const day = Date.parse(`${raceDate.slice(0, 10)}T23:59:59Z`);
    return Number.isFinite(day) && day >= Date.now();
  }, [raceDate]);
  const query = useCourseWeather(isUpcoming ? raceId : null);
  const value = useMemo<StationWeather>(() => {
    const state = selectCourseWeatherView(query);
    return { state, locale, lines: state.kind === "forecast" ? buildRaceDayStationLines(state.forecast, stations, locale) : {} };
  }, [query, stations, locale]);
  return <StationWeatherContext.Provider value={value}>{children}</StationWeatherContext.Provider>;
}

/** Sky tint of the band, by weather family (the app also animates it; the web keeps it still). */
const BAND_TONE: Record<WeatherGlyphKind, string> = {
  clear: "bg-amber-50",
  partly: "bg-amber-50/70",
  clear_night: "bg-indigo-50",
  partly_night: "bg-indigo-50",
  cloudy: "bg-stone-100",
  fog: "bg-stone-100",
  rain: "bg-blue-50",
  snow: "bg-sky-50",
  storm: "bg-violet-50",
  unknown: "bg-stone-100",
};

const ALERT_TONE = {
  heat: "bg-orange-100 text-orange-900",
  cold: "bg-sky-100 text-sky-900",
  wind: "bg-stone-200 text-stone-800",
  rain: "bg-blue-100 text-blue-900",
  storm: "bg-violet-100 text-violet-900",
  snow: "bg-sky-100 text-sky-900",
} as const;

const fill = (template: string, value: string | number) => template.replace("{value}", String(value));

/** Band of one ravito row. Renders nothing until a forecast exists; « Hors prévision » when the row has none. */
export function CourseStationWeatherBand({ stationKey, className = "" }: { stationKey: string; className?: string }) {
  const weather = useContext(StationWeatherContext);
  if (!weather || weather.state.kind !== "forecast") return null;
  const copy = courseWeatherCopy[weather.locale];
  const line = weather.lines[stationKey];
  if (!line) {
    return (
      <p className={`flex items-center gap-1.5 rounded-xl bg-muted px-3 py-1.5 text-xs text-muted-foreground ${className}`}>
        <CourseWeatherGlyph kind="unknown" size={16} />
        {copy.station.title} · {copy.station.outOfForecast}
      </p>
    );
  }
  const temperature = line.temperatureC === null
    ? null
    : line.maxTemperatureC !== null && line.maxTemperatureC !== line.temperatureC
      ? `${line.temperatureC}° – ${line.maxTemperatureC}°`
      : `${line.temperatureC}°`;
  const details = [
    line.feelsLikeC !== null ? fill(copy.station.feelsLike, `${line.feelsLikeC}°`) : null,
    line.windKph !== null ? fill(copy.station.wind, line.windKph) : null,
    line.gustKph !== null ? fill(copy.station.gust, line.gustKph) : null,
    line.precipitationMm !== null && line.precipitationMm > 0
      ? fill(copy.station.precipitation, (Math.round(line.precipitationMm * 10) / 10).toLocaleString(weather.locale === "fr" ? "fr-FR" : "en-US"))
      : null,
    line.precipitationProbability !== null && line.precipitationProbability >= 20 ? fill(copy.station.rainProbability, line.precipitationProbability) : null,
  ].filter(Boolean).join(" · ");
  return (
    <div className={`flex items-start gap-2.5 rounded-xl px-3 py-2 ${BAND_TONE[line.glyph]} ${className}`}>
      <CourseWeatherGlyph kind={line.glyph} label={line.glyphLabel} />
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="flex flex-wrap items-baseline gap-x-2">
          {temperature ? <span className="text-base font-bold tabular-nums text-foreground">{temperature}</span> : null}
          {line.windowLabel ? <span className="text-xs tabular-nums text-muted-foreground">{copy.station.passageWindow.replace("{start}", line.windowLabel)}</span> : null}
        </p>
        {details ? <p className="text-xs tabular-nums text-muted-foreground">{details}</p> : null}
        {line.alerts.length > 0 ? (
          <ul className="flex flex-wrap gap-1.5 pt-0.5" aria-label="Alertes météo">
            {line.alerts.map((alert) => (
              <li key={alert} className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${ALERT_TONE[alert]}`}>{copy.alerts[alert]}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

/** Status shown above the ravito list: forecast not open yet, provider error, or passages out of range. */
export function CourseStationWeatherStatus({ className = "" }: { className?: string }) {
  const weather = useContext(StationWeatherContext);
  if (!weather) return null;
  const copy = courseWeatherCopy[weather.locale];
  const { state } = weather;
  const message = state.kind === "too_early"
    ? copy.tooEarly.replace("{date}", formatLocalDay(state.availableFrom, weather.locale))
    : state.kind === "error"
      ? copy.error
      : state.kind === "forecast" && Object.keys(weather.lines).length === 0
        ? copy.station.fieldOutOfRange
        : null;
  return message ? <p role="status" className={`text-xs text-muted-foreground ${className}`}>{message}</p> : null;
}

/** Forecast date, estimated-start note and the MET Norway attribution (required wherever a forecast is shown). */
export function CourseStationWeatherFooter({ className = "" }: { className?: string }) {
  const weather = useContext(StationWeatherContext);
  if (!weather || weather.state.kind !== "forecast") return null;
  const copy = courseWeatherCopy[weather.locale];
  const { forecast } = weather.state;
  const note = startEstimateNote(forecast, weather.locale);
  return (
    <p className={`text-xs text-muted-foreground ${className}`}>
      {note ? <>{note} · </> : null}
      {copy.forecastOn.replace("{date}", formatFetchedAt(forecast.fetchedAt, forecast.timeZone, weather.locale))} ·{" "}
      <a href={forecast.source.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
        {forecast.source.attribution}
      </a>
    </p>
  );
}

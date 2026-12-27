"use client";

import { useCallback, useEffect, useState } from "react";

import type { EstimableRace } from "../../lib/race-estimate-search";
import {
  TOOL_COURSE_PRESETS,
  TOOL_DISTANCE_MAX_KM,
  TOOL_DISTANCE_MIN_KM,
  TOOL_GAIN_MAX_M,
  parseToolDistanceKm,
  parseToolGainM,
  takeHandedOverToolCourse,
  type HandedOverToolCourse,
  type ToolCourse,
  type ToolCoursePresetId,
} from "../../lib/tool-course";
import { Input } from "../ui/input";
import { RacePicker } from "./RacePicker";
import { ToolPresetGrid } from "./ToolPresetGrid";

const DEFAULT_PRESET = TOOL_COURSE_PRESETS[1];

type CourseErrors = { distance?: string; gain?: string };

/**
 * Course of a public tool: a typical format, a catalogue race or typed figures. `onChange`
 * runs on every edit, so the tool can hide a result that no longer matches the form. `onHandOver`
 * receives what the previous tool left. Both must be stable (`useCallback`).
 */
export function useToolCourse(onChange: () => void, onHandOver?: (course: HandedOverToolCourse) => void) {
  const [presetId, setPresetId] = useState<ToolCoursePresetId | null>(DEFAULT_PRESET.id);
  const [distance, setDistance] = useState(String(DEFAULT_PRESET.distanceKm));
  const [gain, setGain] = useState(String(DEFAULT_PRESET.elevationGainM));
  const [race, setRace] = useState<EstimableRace | null>(null);
  const [errors, setErrors] = useState<CourseErrors>({});

  const fill = useCallback((course: Pick<ToolCourse, "distanceKm" | "elevationGainM">) => {
    setDistance(String(course.distanceKm).replace(".", ","));
    setGain(String(Math.round(course.elevationGainM)));
    setErrors({});
    onChange();
  }, [onChange]);

  // The course of the previous tool, when the runner came from its result.
  useEffect(() => {
    const course = takeHandedOverToolCourse();
    if (!course) return;
    setPresetId(null);
    setRace(course.race);
    fill(course);
    onHandOver?.(course);
  }, [fill, onHandOver]);

  const release = () => {
    setPresetId(null);
    setRace(null);
    setErrors({});
    onChange();
  };

  return {
    presetId,
    distance,
    gain,
    race,
    errors,
    choosePreset: (preset: (typeof TOOL_COURSE_PRESETS)[number]) => {
      setPresetId(preset.id);
      setRace(null);
      fill(preset);
    },
    chooseRace: (next: EstimableRace) => {
      setPresetId(null);
      setRace(next);
      fill(next);
    },
    clearRace: release,
    editDistance: (value: string) => {
      release();
      setDistance(value.replace(/[^\d.,\s]/g, "").slice(0, 6));
    },
    editGain: (value: string) => {
      release();
      setGain(value.replace(/[^\d\s]/g, "").slice(0, 7));
    },
    /** The course to calculate, or null after showing what is missing. */
    read: (): ToolCourse | null => {
      // The published figures of a chosen race, not their rounded text.
      const distanceKm = race?.distanceKm ?? parseToolDistanceKm(distance);
      const elevationGainM = race?.elevationGainM ?? parseToolGainM(gain);
      setErrors({
        distance:
          distanceKm === null ? `Indique une distance entre ${TOOL_DISTANCE_MIN_KM} et ${TOOL_DISTANCE_MAX_KM} km.` : undefined,
        gain:
          elevationGainM === null
            ? `Indique un dénivelé positif entre 0 et ${TOOL_GAIN_MAX_M.toLocaleString("fr-FR")} m.`
            : undefined,
      });
      return distanceKm === null || elevationGainM === null ? null : { distanceKm, elevationGainM, race };
    },
  };
}

export function ToolCourseFields({ course, disabled }: { course: ReturnType<typeof useToolCourse>; disabled: boolean }) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Ta course</p>
        <ToolPresetGrid
          presets={TOOL_COURSE_PRESETS}
          activeId={course.presetId}
          disabled={disabled}
          onSelect={course.choosePreset}
        />
      </div>
      <RacePicker selected={course.race} disabled={disabled} onSelect={course.chooseRace} onClear={course.clearRace} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField
          id="tool-course-distance"
          label="Distance"
          unit="km"
          inputMode="decimal"
          value={course.distance}
          disabled={disabled}
          error={course.errors.distance}
          onChange={course.editDistance}
        />
        <NumberField
          id="tool-course-gain"
          label="Dénivelé positif"
          unit="m"
          inputMode="numeric"
          value={course.gain}
          disabled={disabled}
          error={course.errors.gain}
          onChange={course.editGain}
        />
      </div>
    </div>
  );
}

function NumberField({
  id,
  label,
  unit,
  inputMode,
  value,
  disabled,
  error,
  onChange,
}: {
  id: string;
  label: string;
  unit: string;
  inputMode: "decimal" | "numeric";
  value: string;
  disabled: boolean;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold text-foreground">{label}</label>
      <div className="relative">
        <Input
          id={id}
          inputMode={inputMode}
          autoComplete="off"
          value={value}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          className="h-12 pr-10 text-lg font-bold tabular-nums"
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
          {unit}
        </span>
      </div>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm font-medium text-pace-semantic-danger">{error}</p>
      ) : null}
    </div>
  );
}

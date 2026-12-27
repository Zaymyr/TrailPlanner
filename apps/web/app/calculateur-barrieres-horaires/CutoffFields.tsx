"use client";

import { Input } from "../../components/ui/input";
import { Select } from "../../components/ui/Select";
import { CUTOFF_MAX_DAY_OFFSET } from "../../lib/cutoff-calculator";
import { FINISH_KEY, type CutoffOrigin, type useCutoffInput } from "./useCutoffInput";

const ORIGIN_NOTES: Record<CutoffOrigin, string | null> = {
  example: "Ces heures sont un exemple. Recopie celles du règlement de ta course.",
  searching: "On cherche les barrières de cette course…",
  published: "Barrières publiées par l’organisateur. Vérifie-les dans son règlement avant de partir.",
  unknown: "On n’a pas encore les barrières de cette course. Recopie celles de son règlement.",
  typed: null,
};

const DAY_OFFSETS = Array.from({ length: CUTOFF_MAX_DAY_OFFSET + 1 }, (_, dayOffset) => dayOffset);

const fieldClassName = "h-11 !px-2 text-center !text-base font-semibold tabular-nums";
/** On a phone the clock icon would hide the minutes; a tap on the field opens the picker anyway. */
const timeFieldClassName = `${fieldClassName} max-sm:[&::-webkit-calendar-picker-indicator]:hidden`;
const labelClassName = "block text-sm font-semibold text-foreground";

/** Start time, intermediate cutoffs, then the finish on its own line. */
export function CutoffFields({ cutoffs, disabled }: { cutoffs: ReturnType<typeof useCutoffInput>; disabled: boolean }) {
  const { rows, finish, errors, showsDays } = cutoffs;
  const note = ORIGIN_NOTES[cutoffs.origin];
  const gridClassName = `grid items-center gap-1.5 sm:gap-2 ${
    showsDays
      ? "grid-cols-[3.25rem_minmax(0,1fr)_4.75rem_1.75rem] sm:grid-cols-[4rem_minmax(0,1fr)_5rem_2.25rem]"
      : "grid-cols-[4.5rem_minmax(0,1fr)_2.25rem]"
  }`;

  return (
    <fieldset className="min-w-0 space-y-4" disabled={disabled}>
      <legend className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Tes barrières horaires</legend>

      <div className="mt-2 space-y-2">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="cutoff-start" className={labelClassName}>Heure de départ</label>
          <div className="w-36 shrink-0">
            <Input
              id="cutoff-start"
              type="time"
              value={cutoffs.startTime}
              aria-invalid={Boolean(errors.start)}
              aria-describedby={errors.start ? "cutoff-start-error" : undefined}
              onChange={(event) => cutoffs.editStartTime(event.target.value)}
              className={timeFieldClassName}
            />
          </div>
        </div>
        <FieldError id="cutoff-start-error" message={errors.start} />
      </div>

      <div className="space-y-2">
        <div aria-live="polite">{note ? <p className="text-sm leading-6 text-muted-foreground">{note}</p> : null}</div>
        <div aria-hidden="true" className={`${gridClassName} text-xs font-semibold text-muted-foreground`}>
          <span>Km</span>
          <span>Heure limite</span>
          {showsDays ? <span>Jour</span> : null}
        </div>
        <ul className="space-y-2">
          {rows.map((row, index) => (
            <li key={row.key} className="space-y-1">
              {row.name ? <p className="truncate text-sm font-medium text-foreground">{row.name}</p> : null}
              <div className={gridClassName}>
                <Input
                  aria-label={`Km de la barrière ${index + 1}`}
                  inputMode="decimal"
                  autoComplete="off"
                  value={row.km}
                  aria-invalid={Boolean(errors[row.key])}
                  aria-describedby={errors[row.key] ? `${row.key}-error` : undefined}
                  onChange={(event) => cutoffs.editRow(row.key, { km: event.target.value.replace(/[^\d.,]/g, "").slice(0, 6) })}
                  className={fieldClassName}
                />
                <Input
                  aria-label={`Heure limite de la barrière ${index + 1}`}
                  type="time"
                  value={row.time}
                  aria-invalid={Boolean(errors[row.key])}
                  aria-describedby={errors[row.key] ? `${row.key}-error` : undefined}
                  onChange={(event) => cutoffs.editRow(row.key, { time: event.target.value })}
                  className={timeFieldClassName}
                />
                {showsDays ? (
                  <DaySelect
                    label={`Jour de la barrière ${index + 1}`}
                    value={row.dayOffset ?? cutoffs.getDayOffset(row.key)}
                    onChange={(dayOffset) => cutoffs.editRow(row.key, { dayOffset })}
                  />
                ) : null}
                <button
                  type="button"
                  aria-label={`Retirer la barrière ${index + 1}`}
                  onClick={() => cutoffs.removeRow(row.key)}
                  className="inline-flex h-11 w-full items-center justify-center rounded-md text-xl leading-none text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  ×
                </button>
              </div>
              <FieldError id={`${row.key}-error`} message={errors[row.key]} />
            </li>
          ))}
          <li className="space-y-1">
            <p className="text-sm font-medium text-foreground">Arrivée</p>
            <div className={gridClassName}>
              <span className="text-center text-base font-semibold tabular-nums text-muted-foreground">
                {cutoffs.finishKm?.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) ?? "?"}
              </span>
              <Input
                aria-label="Heure limite d’arrivée"
                type="time"
                value={finish.time}
                aria-invalid={Boolean(errors[FINISH_KEY])}
                aria-describedby={errors[FINISH_KEY] ? "cutoff-finish-error" : undefined}
                onChange={(event) => cutoffs.editFinish({ time: event.target.value })}
                className={timeFieldClassName}
              />
              {showsDays ? (
                <DaySelect
                  label="Jour de la barrière d’arrivée"
                  value={finish.dayOffset ?? cutoffs.getDayOffset(FINISH_KEY)}
                  onChange={(dayOffset) => cutoffs.editFinish({ dayOffset })}
                />
              ) : null}
            </div>
            <FieldError id="cutoff-finish-error" message={errors[FINISH_KEY]} />
          </li>
        </ul>
        {cutoffs.canAddRow ? (
          <button
            type="button"
            onClick={cutoffs.addRow}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline"
          >
            + Ajouter une barrière
          </button>
        ) : null}
        <FieldError id="cutoff-list-error" message={errors.list} />
      </div>
    </fieldset>
  );
}

/** « J » is the day of the start. */
function DaySelect({ label, value, onChange }: { label: string; value: number; onChange: (dayOffset: number) => void }) {
  return (
    <Select aria-label={label} value={value} onChange={(event) => onChange(Number(event.target.value))}>
      {DAY_OFFSETS.map((dayOffset) => (
        <option key={dayOffset} value={dayOffset}>{dayOffset ? `J+${dayOffset}` : "J"}</option>
      ))}
    </Select>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} role="alert" className="text-sm font-medium text-pace-semantic-danger">{message}</p>
  ) : null;
}

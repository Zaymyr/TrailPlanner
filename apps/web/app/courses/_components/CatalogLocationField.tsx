"use client";

import { useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { cn } from "../../../components/utils";
import { CATALOG_RADII_KM, DEFAULT_CATALOG_RADIUS_KM, OWN_POSITION_LABEL, type CatalogLocation } from "../catalog-location";

type Place = Pick<CatalogLocation, "lat" | "lng"> & { label: string };
type TownSuggestion = Place & { subtitle: string | null };

const MIN_QUERY_LENGTH = 3;
const SEARCH_DELAY_MS = 280;
const GEOLOCATION_OPTIONS: PositionOptions = { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 };

const TOWN_SEARCH_DOWN = "La recherche de ville ne répond pas. Réessaie dans un instant.";
const POSITION_DENIED = "Position non partagée. Indique plutôt une ville ou un code postal.";
const POSITION_UNAVAILABLE = "Position introuvable. Indique plutôt une ville ou un code postal.";

const roundTo = (value: number, decimals: number) => Number(value.toFixed(decimals));

/** Throws when the search is unavailable, so that « no result » and « no answer » stay distinct. */
const searchTowns = async (query: string, signal?: AbortSignal): Promise<TownSuggestion[]> => {
  const params = new URLSearchParams({ kind: "town", q: query });
  const response = await fetch(`/api/location-search?${params.toString()}`, { signal, cache: "no-store" });
  if (!response.ok) throw new Error(`Town search responded ${response.status}`);
  const payload = (await response.json()) as { suggestions?: TownSuggestion[] };
  return payload.suggestions ?? [];
};

/**
 * « Near me » controls of the catalogue form. The place travels as hidden fields of the
 * surrounding GET form, so the search still is one plain URL rendered by the server.
 *
 * Privacy: the browser position is asked only on click and rounded to 0.1 degree (about 10 km)
 * here, before it enters the URL. It is never stored.
 */
export function CatalogLocationField({
  location,
  fieldClassName,
  className,
}: {
  location: CatalogLocation | null;
  fieldClassName: string;
  className?: string;
}) {
  const initialPlace = location ? { lat: location.lat, lng: location.lng, label: location.label ?? OWN_POSITION_LABEL } : null;
  const [place, setPlace] = useState<Place | null>(initialPlace);
  const [text, setText] = useState(initialPlace?.label ?? "");
  const [suggestions, setSuggestions] = useState<TownSuggestion[]>([]);
  const [suggestedFor, setSuggestedFor] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [isFocused, setIsFocused] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();

  const typedTown = text.trim();
  const isPlaceCurrent = place !== null && typedTown === place.label;
  const isPending = typedTown.length > 0 && !isPlaceCurrent;

  const submitPlace = (nextPlace: Place) => {
    // The hidden fields must be in the form before it is submitted.
    flushSync(() => {
      setPlace(nextPlace);
      setText(nextPlace.label);
      setSuggestions([]);
      setMessage(null);
    });
    inputRef.current?.form?.requestSubmit();
  };

  const submitTown = (town: TownSuggestion) =>
    submitPlace({ label: town.label, lat: roundTo(town.lat, 2), lng: roundTo(town.lng, 2) });

  useEffect(() => {
    if (!isFocused || !isPending || typedTown.length < MIN_QUERY_LENGTH) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const towns = await searchTowns(typedTown, controller.signal);
        setSuggestions(towns);
        setSuggestedFor(typedTown);
        setActiveIndex(0);
      } catch {
        // Typing goes on: the error is only worth a message when the form is submitted.
        if (!controller.signal.aborted) setSuggestions([]);
      }
    }, SEARCH_DELAY_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [isFocused, isPending, typedTown]);

  // A town typed but not picked would otherwise be dropped silently by « Rechercher ».
  useEffect(() => {
    const form = inputRef.current?.form;
    if (!form || !isPending) return;
    const resolveTypedTown = async (event: SubmitEvent) => {
      event.preventDefault();
      try {
        const [town] = typedTown.length < MIN_QUERY_LENGTH ? [] : await searchTowns(typedTown);
        if (town) submitTown(town);
        else setMessage(`Aucune ville trouvée pour « ${typedTown} ».`);
      } catch {
        setMessage(TOWN_SEARCH_DOWN);
      }
    };
    form.addEventListener("submit", resolveTypedTown);
    return () => form.removeEventListener("submit", resolveTypedTown);
  });

  const failLocating = (reason: string) => {
    setIsLocating(false);
    setMessage(reason);
    inputRef.current?.focus();
  };

  const locate = () => {
    if (!("geolocation" in navigator)) {
      failLocating(POSITION_UNAVAILABLE);
      return;
    }
    setIsLocating(true);
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false);
        submitPlace({ label: OWN_POSITION_LABEL, lat: roundTo(coords.latitude, 1), lng: roundTo(coords.longitude, 1) });
      },
      (error) => failLocating(error.code === error.PERMISSION_DENIED ? POSITION_DENIED : POSITION_UNAVAILABLE),
      GEOLOCATION_OPTIONS,
    );
  };

  const isOpen = isFocused && suggestions.length > 0;

  return (
    <>
      <div className={cn("flex min-w-0 items-end gap-2", className)}>
        <div className="relative min-w-0 flex-1 text-xs font-medium text-muted-foreground">
          <label htmlFor={`${id}-town`}>Autour d’une ville</label>
          <input
            ref={inputRef}
            id={`${id}-town`}
            type="text"
            value={text}
            maxLength={80}
            placeholder="Ville ou code postal"
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-controls={isOpen ? `${id}-towns` : undefined}
            aria-activedescendant={isOpen ? `${id}-town-${activeIndex}` : undefined}
            aria-describedby={message ? `${id}-message` : undefined}
            className={fieldClassName}
            onFocus={(event) => {
              setIsFocused(true);
              event.target.select();
            }}
            onBlur={() => setIsFocused(false)}
            onChange={(event) => {
              setText(event.target.value);
              setMessage(null);
            }}
            onKeyDown={(event) => {
              if (!isOpen) return;
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                const step = event.key === "ArrowDown" ? 1 : -1;
                setActiveIndex((current) => (current + step + suggestions.length) % suggestions.length);
              } else if (event.key === "Enter" && suggestedFor === typedTown) {
                // Still listing the towns of an earlier text: let the form submit, which searches again.
                event.preventDefault();
                submitTown(suggestions[activeIndex]);
              } else if (event.key === "Escape") {
                setSuggestions([]);
              }
            }}
          />
          {isOpen ? (
            <div className="absolute left-0 top-full z-30 mt-1 w-max min-w-full max-w-[min(20rem,80vw)] overflow-hidden rounded-xl border border-border bg-card shadow-lg">
              <ul id={`${id}-towns`} role="listbox" aria-label="Villes proposées">
                {suggestions.map((town, index) => (
                  <li
                    key={`${town.label}-${town.lat}-${town.lng}`}
                    id={`${id}-town-${index}`}
                    role="option"
                    aria-selected={index === activeIndex}
                    className={cn("cursor-pointer px-3 py-2 text-sm hover:bg-brand-surface", index === activeIndex && "bg-brand-surface")}
                    // Keeps the focus in the field, so the list is still there when the click lands.
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => submitTown(town)}
                  >
                    <span className="block font-medium text-foreground">{town.label}</span>
                    {town.subtitle ? <span className="block text-xs text-muted-foreground">{town.subtitle}</span> : null}
                  </li>
                ))}
              </ul>
              <p className="border-t border-border px-3 py-1 text-[11px] text-muted-foreground">geo.api.gouv.fr, © OpenStreetMap</p>
            </div>
          ) : null}
        </div>

        {isPlaceCurrent ? (
          <label className="w-[6.5rem] shrink-0 space-y-1 text-xs font-medium text-muted-foreground">
            Rayon
            <select name="rayon" defaultValue={location?.radiusKm ?? DEFAULT_CATALOG_RADIUS_KM} className={fieldClassName}>
              {CATALOG_RADII_KM.map((radius) => <option key={radius} value={radius}>{radius} km</option>)}
            </select>
          </label>
        ) : null}

        <button
          type="button"
          onClick={locate}
          disabled={isLocating}
          className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-brand-border px-3 text-sm font-semibold text-brand transition hover:bg-brand-surface disabled:opacity-60"
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className={cn("h-4 w-4 shrink-0", isLocating && "animate-pulse")}>
            <circle cx="10" cy="10" r="5" />
            <path d="M10 1.5V5M10 15v3.5M1.5 10H5M15 10h3.5" strokeLinecap="round" />
          </svg>
          <span className={cn(isPlaceCurrent && "sr-only")}>{isLocating ? "Recherche…" : "Près de moi"}</span>
        </button>

        {isPlaceCurrent ? (
          <>
            <input type="hidden" name="lieu" value={place.label} />
            <input type="hidden" name="lat" value={place.lat} />
            <input type="hidden" name="lng" value={place.lng} />
          </>
        ) : null}
      </div>
      <p id={`${id}-message`} role="status" className={cn("col-span-full text-sm text-foreground lg:order-last", !message && "sr-only")}>{message}</p>
    </>
  );
}

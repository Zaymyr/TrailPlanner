"use client";

import React from "react";
import { isLocale, LOCALE_OPTIONS, type LocaleOption } from "@trailplanner/shared";

import { useI18n } from "./i18n-provider";

const defaultClassName =
  "flex min-h-11 items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground shadow-sm transition focus-within:border-[hsl(var(--brand))] hover:border-[hsl(var(--brand))]";

type LanguageSelectProps = {
  className?: string;
  /** Languages offered; defaults to every language of the registry. */
  options?: ReadonlyArray<LocaleOption<string>>;
};

/**
 * Language picker. It lists the registry, so a language added there shows up
 * here without any change. Each language is written in its own name, which is
 * what a visitor who cannot read the current language looks for.
 */
export function LanguageSelect({ className = defaultClassName, options = LOCALE_OPTIONS }: LanguageSelectProps) {
  const { locale, setLocale, t } = useI18n();

  return (
    <label className={className}>
      <span className="text-xs uppercase tracking-[0.12em] text-muted-foreground">{t.navigation.language}</span>
      <select
        value={locale}
        onChange={(event) => {
          if (isLocale(event.target.value)) setLocale(event.target.value);
        }}
        className="min-h-9 cursor-pointer rounded border border-border bg-background px-2 py-1 text-sm font-semibold text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {options.map((option) => (
          <option key={option.code} value={option.code} lang={option.code}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

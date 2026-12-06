// @vitest-environment jsdom

import { createElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCALE_OPTIONS } from "@trailplanner/shared";

import { LanguageSelect } from "./language-select";

const setLocale = vi.fn();

vi.mock("./i18n-provider", () => ({
  useI18n: () => ({ locale: "fr", setLocale, t: { navigation: { language: "Langue" } } }),
}));

afterEach(() => {
  cleanup();
  setLocale.mockClear();
});

describe("LanguageSelect", () => {
  it("offers every language of the registry under its own name", () => {
    render(createElement(LanguageSelect));

    const select = screen.getByLabelText("Langue") as HTMLSelectElement;
    expect(select.value).toBe("fr");
    expect([...select.options].map((option) => option.textContent)).toEqual(
      LOCALE_OPTIONS.map((option) => option.label),
    );
  });

  it("switches to the chosen language", () => {
    render(createElement(LanguageSelect));

    fireEvent.change(screen.getByLabelText("Langue"), { target: { value: "en" } });
    expect(setLocale).toHaveBeenCalledWith("en");
  });

  it("lists a language added to the registry and ignores an unknown value", () => {
    render(
      createElement(LanguageSelect, {
        options: [
          ...LOCALE_OPTIONS,
          { code: "es", label: "Español", shortLabel: "ES", intlTag: "es-ES", languageTag: "es-ES", ogLocale: "es_ES" },
        ],
      }),
    );

    const select = screen.getByLabelText("Langue") as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toEqual(["fr", "en", "es"]);

    // "es" is not in the real registry yet, so it must not be stored as the language.
    fireEvent.change(select, { target: { value: "es" } });
    expect(setLocale).not.toHaveBeenCalled();
  });
});

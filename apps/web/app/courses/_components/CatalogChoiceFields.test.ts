// @vitest-environment jsdom

import { createElement, type ReactElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CatalogDateField, CatalogRegionField } from "./CatalogChoiceFields";

vi.hoisted(async () => {
  (globalThis as { React?: unknown }).React = await import("react");
});

afterEach(cleanup);

const renderInForm = (field: ReactElement) => {
  const { container } = render(createElement("form", null, field));
  const form = container.querySelector("form") as HTMLFormElement;
  return {
    values: (name: string) => new FormData(form).getAll(name),
    summary: () => container.querySelector("summary")?.textContent,
    menu: container.querySelector("details") as HTMLDetailsElement,
  };
};

describe("region field", () => {
  const options = [
    { value: "bretagne", label: "Bretagne", count: 11 },
    { value: "corse", label: "Corse", count: 1 },
  ];

  it("sends every checked region and sums them up", () => {
    const { values, summary } = renderInForm(createElement(CatalogRegionField, { options, regions: [], fieldClassName: "" }));
    expect(summary()).toBe("Région : Toutes");

    fireEvent.click(screen.getByLabelText(/^Corse/));
    expect(summary()).toBe("Région : Corse");
    fireEvent.click(screen.getByLabelText(/^Bretagne/));
    expect(summary()).toBe("Région : 2 régions");
    expect(values("region")).toEqual(["bretagne", "corse"]);

    fireEvent.click(screen.getByRole("button", { name: "Effacer" }));
    expect(values("region")).toEqual([]);
  });

  it("closes on Escape and on a press outside", () => {
    const { menu } = renderInForm(createElement(CatalogRegionField, { options, regions: ["corse"], fieldClassName: "" }));
    menu.open = true;
    fireEvent.keyDown(screen.getByLabelText(/^Corse/), { key: "Escape" });
    expect(menu.open).toBe(false);

    menu.open = true;
    fireEvent.pointerDown(screen.getByLabelText(/^Corse/));
    expect(menu.open).toBe(true);
    fireEvent.pointerDown(document.body);
    expect(menu.open).toBe(false);
  });
});

describe("date field", () => {
  const options = {
    months: [{ value: "mai-2027", label: "Mai 2027", count: 3 }, { value: "juin-2027", label: "Juin 2027", count: 2 }],
    weekends: [{ month: "Mai 2027", options: [{ value: "2027-05-15", label: "15–16 mai", count: 3 }] }],
  };

  it("lets one kind of choice replace the others", () => {
    const { values, summary } = renderInForm(
      createElement(CatalogDateField, { options, weekend: "", months: [], period: "past", fieldClassName: "" }),
    );
    expect(summary()).toBe("Dates : Passées");

    fireEvent.click(screen.getByLabelText(/^Mai 2027/));
    fireEvent.click(screen.getByLabelText(/^Juin 2027/));
    expect(summary()).toBe("Dates : 2 mois");
    expect([values("mois"), values("period")]).toEqual([["mai-2027", "juin-2027"], ["upcoming"]]);

    fireEvent.change(screen.getByLabelText(/week-end précis/), { target: { value: "2027-05-15" } });
    expect(summary()).toBe("Dates : 15–16 mai");
    expect([values("weekend"), values("mois")]).toEqual([["2027-05-15"], []]);

    fireEvent.change(screen.getByLabelText("Ou une période"), { target: { value: "all" } });
    expect(summary()).toBe("Dates : Toutes");
    expect(values("weekend")).toEqual([""]);
  });
});

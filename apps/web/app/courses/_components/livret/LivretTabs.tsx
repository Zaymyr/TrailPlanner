"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

export type LivretTab = { id: string; label: string; icon?: ReactNode };

/**
 * Tabs of the web Livret coureur, in the same order as the app. Every panel
 * is server-rendered and stays in the document (inactive ones are `hidden`),
 * so crawlers read the whole Livret in the HTML; switching tabs needs JavaScript.
 *
 * `hashes` maps a URL fragment to a tab (`#materiel`, legacy `#ravitos`…);
 * the primary bar also writes the fragment so a tab can be shared.
 */
export function LivretTabs({
  tabs,
  initialTab,
  panels,
  label,
  idPrefix,
  variant = "primary",
  hashes = {},
  hashByTab,
  lead,
}: {
  /** Content shown between the tab bar and the panels, whatever the active tab. */
  lead?: ReactNode;
  tabs: LivretTab[];
  initialTab: string;
  panels: Record<string, ReactNode>;
  /** Accessible name of the tab list. */
  label: string;
  /** Prefix of the tab and panel element ids. */
  idPrefix: string;
  variant?: "primary" | "secondary";
  /** URL fragment → tab id. */
  hashes?: Record<string, string>;
  /** Tab id → URL fragment written on selection (primary bar only). */
  hashByTab?: Record<string, string>;
}) {
  const [active, setActive] = useState(initialTab);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const apply = (scroll: boolean) => {
      const target = hashes[window.location.hash.slice(1)];
      if (!target || !tabs.some((tab) => tab.id === target)) return;
      setActive(target);
      if (scroll) rootRef.current?.scrollIntoView({ block: "start" });
    };
    apply(variant === "primary");
    const onHashChange = () => apply(variant === "primary");
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
    // The tab list and the fragment map are static for a rendered page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const select = useCallback((id: string) => {
    setActive(id);
    const root = rootRef.current;
    if (variant !== "primary" || !root) return;
    const hash = hashByTab?.[id];
    if (hash) window.history.replaceState(null, "", `#${hash}`);
    // Like the app, a new tab starts at its top when the bar is already pinned.
    if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ block: "start" });
  }, [hashByTab, variant]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length]!;
    select(next.id);
    document.getElementById(`${idPrefix}-tab-${next.id}`)?.focus();
  };

  const primary = variant === "primary";
  return (
    <div ref={rootRef} className={primary ? "scroll-mt-0 space-y-4" : "space-y-4"}>
      {tabs.length > 1 ? (
        <div
          role="tablist"
          aria-label={label}
          className={primary
            ? "sticky top-0 z-20 -mx-4 grid auto-cols-fr grid-flow-col border-b border-border bg-background/95 px-1 backdrop-blur sm:mx-0 sm:rounded-xl sm:border sm:px-2"
            : "flex gap-1 overflow-x-auto rounded-xl border border-border bg-card p-1 [scrollbar-width:none]"}
        >
          {tabs.map((tab, index) => {
            const selected = tab.id === active;
            return (
              <button
                key={tab.id}
                id={`${idPrefix}-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`${idPrefix}-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => select(tab.id)}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={primary
                  ? `flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 border-b-2 px-1 py-1.5 text-xs font-semibold transition sm:flex-row sm:gap-2 sm:text-sm ${
                      selected ? "border-brand text-brand" : "border-transparent text-muted-foreground hover:text-foreground"
                    }`
                  : `min-h-10 shrink-0 grow rounded-lg px-3 text-sm font-semibold transition ${
                      selected ? "bg-brand text-brand-foreground" : "text-muted-foreground hover:bg-brand-surface hover:text-brand"
                    }`}
              >
                {tab.icon ? <span aria-hidden="true" className="shrink-0">{tab.icon}</span> : null}
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      {lead}
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`${idPrefix}-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={tabs.length > 1 ? `${idPrefix}-tab-${tab.id}` : undefined}
          hidden={tab.id !== active}
          className="space-y-4"
        >
          {panels[tab.id]}
        </div>
      ))}
    </div>
  );
}

/**
 * Renders its children only while the wrapper has a size, i.e. while its tab is
 * shown: the Leaflet map cannot measure itself inside a hidden panel. Following
 * the size both ways also covers a page opened on another tab's fragment, where
 * the panel is visible for one frame before the fragment hides it.
 */
export function MountWhenShown({ children, placeholderClassName }: { children: ReactNode; placeholderClassName?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    if (typeof ResizeObserver === "undefined") {
      setShown(true);
      return undefined;
    }
    const sync = () => setShown(element.clientWidth > 0);
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <div ref={ref}>{shown ? children : <div className={placeholderClassName} />}</div>;
}

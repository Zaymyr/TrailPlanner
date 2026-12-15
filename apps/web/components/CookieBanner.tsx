"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { COOKIE_CONSENT_EVENT, CookieConsentValue, getCookieConsent, setCookieConsent } from "../lib/cookies/consent";

export function CookieBanner() {
  const pathname = usePathname();
  const [isVisible, setIsVisible] = useState<boolean>(false);
  // Widgets framed on third-party sites set no non-essential cookie, so they never ask.
  const isEmbed = pathname?.startsWith("/embed/") ?? false;

  useEffect(() => {
    const consent = getCookieConsent();

    if (!consent) {
      setIsVisible(true);
    }

    const handleConsentChange = () => {
      const updatedConsent = getCookieConsent();
      setIsVisible(!updatedConsent);
    };

    window.addEventListener(COOKIE_CONSENT_EVENT, handleConsentChange);

    return () => {
      window.removeEventListener(COOKIE_CONSENT_EVENT, handleConsentChange);
    };
  }, []);

  const handleChoice = (value: CookieConsentValue) => {
    setCookieConsent(value);
    setIsVisible(false);
  };

  if (!isVisible || isEmbed) {
    return null;
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 w-full border border-brand-border bg-card/95 p-3 text-foreground shadow-xl shadow-[rgba(45,80,22,0.14)] backdrop-blur sm:p-4 dark:border-emerald-500/30 dark:bg-slate-950/95 dark:shadow-emerald-950/40">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="space-y-1 text-xs leading-5 text-foreground sm:text-base">
          <p className="font-semibold text-foreground">Gestion des cookies</p>
          <p className="text-muted-foreground">
            Nous utilisons des cookies pour analyser le trafic et améliorer votre expérience. Vous pouvez accepter ou
            refuser les cookies non essentiels.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <button
            type="button"
            aria-label="Tout refuser"
            onClick={() => handleChoice("refused")}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition hover:border-brand-border hover:bg-brand-surface hover:text-brand focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--brand))] sm:w-auto sm:px-4 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-emerald-400/60 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-100 dark:focus-visible:outline-emerald-400"
          >
            Tout refuser
          </button>
          <button
            type="button"
            aria-label="Tout accepter"
            onClick={() => handleChoice("accepted")}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-brand px-3 py-2 text-sm font-semibold text-brand-foreground shadow-sm shadow-[rgba(45,80,22,0.12)] transition hover:bg-brand-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--brand))] sm:w-auto sm:px-4 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 dark:focus-visible:outline-emerald-400"
          >
            Tout accepter
          </button>
        </div>
      </div>
    </div>
  );
}

import Link from "next/link";
import type { Route } from "next";
import type { ReactNode } from "react";

import { Button } from "../ui/button";

/**
 * Shared layout of the account pages (sign-in, sign-up, forgot/reset password, OAuth callback).
 * Light theme tokens only: a narrow card, a bold title and readable status colors on the cream background.
 */
export function AuthCard({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  /** Secondary navigation under the card body (e.g. « Pas encore de compte ? Créer un compte »). */
  footer?: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-md">
      <section className="flex flex-col gap-6 rounded-2xl border border-border bg-card p-6 text-foreground shadow-sm sm:p-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold leading-tight text-foreground">{title}</h1>
          {description ? <p className="text-sm leading-relaxed text-muted-foreground">{description}</p> : null}
        </header>
        {children}
      </section>
      {footer ? <div className="mt-4 text-center text-sm text-muted-foreground">{footer}</div> : null}
    </div>
  );
}

/** Field-level or form-level error, readable on a white card. */
export function AuthError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm font-medium text-pace-semantic-danger">
      {children}
    </p>
  );
}

/** Positive feedback (account created, email sent, redirecting…). */
export function AuthSuccess({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="text-sm font-medium text-brand">
      {children}
    </p>
  );
}

/** Highlighted block for a state that blocks the form (invalid link, failed OAuth return). */
export function AuthNotice({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-pace-semantic-warning/40 bg-pace-semantic-warningSurface p-4 text-sm text-foreground">
      {children}
    </div>
  );
}

export function AuthTextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href as Route} className="text-sm font-semibold text-brand underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}

export function AuthDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-muted-foreground">
      <div className="h-px flex-1 bg-border" />
      <span>{label}</span>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}

/** Google "G" in its brand colours (decorative; the button label carries the name). */
function GoogleMark() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 48 48" width="18" height="18" className="shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** Apple glyph in the button's text colour (decorative). */
function AppleMark() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="18" height="18" fill="currentColor" className="shrink-0">
      <path d="M16.37 1.43c0 1.14-.46 2.22-1.2 3.01-.8.86-2.1 1.52-3.16 1.43-.13-1.1.41-2.25 1.15-3.01.83-.86 2.2-1.5 3.21-1.43zM20.9 17.1c-.55 1.27-.81 1.84-1.52 2.96-1 1.57-2.4 3.52-4.14 3.54-1.55.02-1.95-1-4.05-.99-2.1.01-2.54 1.01-4.09.99-1.74-.02-3.07-1.78-4.07-3.35C-.79 15.8-1.08 10.7.66 8.03c1.23-1.9 3.18-3.01 5.02-3.01 1.87 0 3.04 1.03 4.59 1.03 1.5 0 2.41-1.03 4.57-1.03 1.63 0 3.36.89 4.59 2.42-4.03 2.21-3.38 7.97.47 9.66z" />
    </svg>
  );
}

export function OAuthButtons({
  googleLabel,
  appleLabel,
  onGoogle,
  onApple,
  error,
}: {
  googleLabel: string;
  appleLabel: string;
  onGoogle: () => void;
  onApple: () => void;
  error?: string | null;
}) {
  return (
    <div className="flex flex-col gap-3">
      <Button type="button" variant="outline" className="h-12 gap-2.5 rounded-xl bg-card text-sm font-semibold" onClick={onGoogle}>
        <GoogleMark />
        {googleLabel}
      </Button>
      <Button
        type="button"
        className="h-12 gap-2.5 rounded-xl bg-foreground text-sm font-semibold text-background hover:bg-foreground/90"
        onClick={onApple}
      >
        <AppleMark />
        {appleLabel}
      </Button>
      {error ? <AuthError>{error}</AuthError> : null}
    </div>
  );
}

/** Class names for the inputs and the primary submit button of the auth forms (16 px text: no iOS zoom). */
export const authInputClassName = "h-12 rounded-xl text-base sm:text-sm";
export const authSubmitClassName = "h-12 w-full rounded-xl text-base font-semibold";

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { useVerifiedSession } from "../../app/hooks/useVerifiedSession";
import { useI18n } from "../../app/i18n-provider";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { emailConsentQueryKey, fetchEmailConsent, saveEmailConsent } from "./email-consent-client";
import { EMAIL_CONSENT_PROMPT_SNOOZE_KEY, shouldShowEmailConsentPrompt } from "./email-consent-prompt";

/** Delay before the popup opens, so it never lands on top of the first paint of the page. */
const OPEN_DELAY_MS = 4000;

const readSnoozed = () => {
  try {
    return window.sessionStorage.getItem(EMAIL_CONSENT_PROMPT_SNOOZE_KEY) === "true";
  } catch {
    return false;
  }
};

const snooze = () => {
  try {
    window.sessionStorage.setItem(EMAIL_CONSENT_PROMPT_SNOOZE_KEY, "true");
  } catch {
    // Storage can be unavailable (private mode): the in-memory state still closes the popup.
  }
};

/**
 * One-time popup asking an identified account that was never asked (OAuth sign-ups, accounts
 * created before the consent existed) whether it wants promos and deals by e-mail.
 * « Oui » and « Non merci » are saved; « Plus tard » only hides it for this browser session.
 */
export function EmailConsentPrompt() {
  const { t } = useI18n();
  const copy = t.profile.emailConsent.prompt;
  const pathname = usePathname() ?? "/";
  const { session } = useVerifiedSession();
  const queryClient = useQueryClient();
  const accessToken = session && !session.isAnonymous ? session.accessToken : null;
  const [delayElapsed, setDelayElapsed] = useState(false);
  const [closed, setClosed] = useState(false);
  const [acceptedMessage, setAcceptedMessage] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    const timer = window.setTimeout(() => setDelayElapsed(true), OPEN_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [accessToken]);

  const consentQuery = useQuery({
    queryKey: emailConsentQueryKey(accessToken ?? "none"),
    queryFn: () => fetchEmailConsent(accessToken ?? ""),
    enabled: Boolean(accessToken) && delayElapsed,
  });

  const mutation = useMutation({
    mutationFn: (optedIn: boolean) => saveEmailConsent(accessToken ?? "", optedIn, "web_prompt"),
    onSuccess: (consent) => {
      if (accessToken) queryClient.setQueryData(emailConsentQueryKey(accessToken), consent);
      if (consent.optedIn) {
        setAcceptedMessage(true);
        window.setTimeout(() => setClosed(true), 2500);
      } else {
        setClosed(true);
      }
    },
    onError: () => setFailed(true),
  });

  const open =
    Boolean(accessToken) &&
    delayElapsed &&
    !closed &&
    (acceptedMessage ||
      shouldShowEmailConsentPrompt({ consent: consentQuery.data, pathname, snoozed: readSnoozed() }));

  const later = () => {
    snooze();
    setClosed(true);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : later())}>
      <DialogContent aria-labelledby="email-consent-prompt-title" className="max-w-md">
        <DialogHeader>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{copy.eyebrow}</p>
          <DialogTitle id="email-consent-prompt-title">{acceptedMessage ? copy.accepted : copy.title}</DialogTitle>
          {acceptedMessage ? null : <DialogDescription>{copy.body}</DialogDescription>}
        </DialogHeader>
        {acceptedMessage ? null : (
          <>
            <p className="text-xs text-muted-foreground">{copy.footnote}</p>
            {failed ? (
              <p role="alert" className="text-sm font-medium text-pace-semantic-danger">
                {t.profile.emailConsent.error}
              </p>
            ) : null}
            <DialogFooter className="gap-2">
              <Button type="button" variant="ghost" onClick={later} disabled={mutation.isPending}>
                {copy.close}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setFailed(false);
                  mutation.mutate(false);
                }}
                disabled={mutation.isPending}
              >
                {copy.decline}
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setFailed(false);
                  mutation.mutate(true);
                }}
                disabled={mutation.isPending}
              >
                {copy.accept}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

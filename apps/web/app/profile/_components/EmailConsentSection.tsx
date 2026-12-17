"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { Switch } from "../../../components/ui/Switch";
import {
  emailConsentQueryKey as consentQueryKey,
  fetchEmailConsent,
  saveEmailConsent,
} from "../../../components/email-consent/email-consent-client";
import { useI18n } from "../../i18n-provider";
import { ProfileError, ProfileSection } from "./ProfileLayout";

/** Opt-in / withdrawal of marketing e-mails (updates, partnerships), saved on toggle. */
export function EmailConsentSection({ accessToken }: { accessToken: string }) {
  const { t, locale } = useI18n();
  const copy = t.profile.emailConsent;
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const [pendingValue, setPendingValue] = useState<boolean | null>(null);

  const consentQuery = useQuery({
    queryKey: consentQueryKey(accessToken),
    queryFn: () => fetchEmailConsent(accessToken),
  });

  const mutation = useMutation({
    mutationFn: (optedIn: boolean) => saveEmailConsent(accessToken, optedIn, "web_settings"),
    onSuccess: (consent) => {
      queryClient.setQueryData(consentQueryKey(accessToken), consent);
      setPendingValue(null);
      setStatus("saved");
    },
    onError: () => {
      setPendingValue(null);
      setStatus("error");
    },
  });

  const consent = consentQuery.data;
  const optedIn = pendingValue ?? consent?.optedIn === true;
  const optedInSince =
    consent?.optedIn && consent.optedInAt
      ? copy.optedInSince.replace(
          "{date}",
          new Date(consent.optedInAt).toLocaleDateString(locale === "fr" ? "fr-FR" : "en-GB", { dateStyle: "long" })
        )
      : null;

  return (
    <ProfileSection id="profile-email-consent" title={copy.title} subtitle={copy.subtitle}>
      <Switch
        id="marketing-email-opt-in"
        checked={optedIn}
        disabled={consentQuery.isLoading || consentQuery.isError || mutation.isPending}
        onCheckedChange={(checked) => {
          setStatus("idle");
          setPendingValue(checked);
          mutation.mutate(checked);
        }}
        label={copy.label}
        description={optedInSince ? `${copy.description} ${optedInSince}` : copy.description}
      />
      {status === "saved" ? (
        <p role="status" className="text-sm font-medium text-brand">
          {copy.saved}
        </p>
      ) : null}
      {status === "error" || consentQuery.isError ? <ProfileError>{copy.error}</ProfileError> : null}
    </ProfileSection>
  );
}

"use client";

import { useEffect, useState } from "react";

import { MegaphoneIcon, PhoneIcon } from "./icons";

/**
 * Emergency contact and last-minute message of the published Livret coureur.
 *
 * Both are read client-side from `/api/racebook-data` (the payload the app
 * renders, CDN-cached and purged on publication): they must not be part of the
 * indexable ISR page, and a last-minute message has to be as fresh as in the app.
 */
type LiveNotices = { emergency: { name: string | null; phone: string } | null; lastMinuteMessage: string | null };

const requests = new Map<string, Promise<LiveNotices | null>>();

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

function loadLiveNotices(raceId: string): Promise<LiveNotices | null> {
  const pending = requests.get(raceId);
  if (pending) return pending;
  const request = fetch(`/api/racebook-data?raceId=${encodeURIComponent(raceId)}`)
    .then(async (response): Promise<LiveNotices | null> => {
      if (!response.ok) return null;
      const payload = record(await response.json());
      const event = record(payload.raceRow).race_events;
      const details = record(record(Array.isArray(event) ? event[0] : event).organizer_details);
      const contact = record(details.emergencyContact);
      const phone = text(contact.phone);
      return {
        emergency: phone ? { name: text(contact.name), phone } : null,
        lastMinuteMessage: text(record(details.services).lastMinuteMessage),
      };
    })
    .catch(() => null);
  requests.set(raceId, request);
  return request;
}

function useLiveNotices(raceId: string) {
  const [notices, setNotices] = useState<LiveNotices | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadLiveNotices(raceId).then((value) => {
      if (!cancelled) setNotices(value);
    });
    return () => {
      cancelled = true;
    };
  }, [raceId]);
  return notices;
}

/** « J-12 » / « Aujourd'hui » next to the race date, computed on the device so the cached page never shows a stale count. */
export function LivretCountdown({ date }: { date: string | null }) {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? "");
    if (!match) return;
    const now = new Date();
    const days = Math.round(
      (Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86_400_000,
    );
    setLabel(days < 0 ? null : days === 0 ? "Aujourd'hui" : `J-${days}`);
  }, [date]);
  return label ? <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold backdrop-blur">{label}</span> : null;
}

/** « Urgence » call action of the hero top row, as in the app. */
export function LivretEmergencyAction({ raceId }: { raceId: string }) {
  const emergency = useLiveNotices(raceId)?.emergency;
  if (!emergency) return null;
  return (
    <a
      href={`tel:${emergency.phone.replace(/[^\d+]/g, "")}`}
      aria-label={`Appeler le numéro d'urgence${emergency.name ? ` (${emergency.name})` : ""} : ${emergency.phone}`}
      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-rose-600 px-3 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
    >
      <PhoneIcon className="h-4 w-4" />
      <span>Urgence</span>
      <span className="font-mono tabular-nums">{emergency.phone}</span>
    </a>
  );
}

/** « Dernière minute » banner shown above the tabs, as in the app. */
export function LivretLastMinute({ raceId }: { raceId: string }) {
  const message = useLiveNotices(raceId)?.lastMinuteMessage;
  if (!message) return null;
  return (
    <div role="status" className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
      <MegaphoneIcon className="mt-0.5 h-5 w-5 text-amber-700" />
      <div className="min-w-0">
        <p className="text-sm font-bold">Dernière minute</p>
        <p className="mt-0.5 whitespace-pre-line text-sm leading-6">{message}</p>
      </div>
    </div>
  );
}

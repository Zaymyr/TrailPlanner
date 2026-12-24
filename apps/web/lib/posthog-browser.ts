"use client";

import type { PostHog } from "posthog-js";

import { canLoadAnalytics } from "./cookies/consent";
import { POSTHOG_HOST, POSTHOG_KEY } from "./posthog-config";

type PostHogCommand = (client: PostHog) => void;
type PostHogProperties = Record<string, unknown>;

const MAX_QUEUED_COMMANDS = 200;

let client: PostHog | null = null;
let loading: Promise<void> | null = null;
let queue: PostHogCommand[] = [];

export function hasPostHogBrowserKey() {
  return POSTHOG_KEY.length > 0;
}

/** True once the library is loading: commands are accepted, and replayed in order when it is there. */
export function isPostHogBrowserReady() {
  return client !== null || loading !== null;
}

function run(command: PostHogCommand) {
  if (client) command(client);
  else if (loading && queue.length < MAX_QUEUED_COMMANDS) queue.push(command);
}

async function loadPostHog() {
  const { default: posthog } = await import("posthog-js");
  // Consent may have been withdrawn while the library was downloading.
  if (!canLoadAnalytics()) {
    queue = [];
    return;
  }

  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    autocapture: true,
    capture_pageleave: true,
    capture_pageview: false,
    defaults: "2026-01-30",
    opt_out_capturing_by_default: false,
  });
  posthog.register({ surface: "web" });
  // A refusal on an earlier visit is stored by PostHog: consent was given again since.
  if (posthog.has_opted_out_capturing()) posthog.opt_in_capturing();
  client = posthog;

  const pending = queue;
  queue = [];
  for (const command of pending) {
    try {
      command(posthog);
    } catch {
      // One failed command must not drop the next ones.
    }
  }
}

/**
 * Downloads and starts PostHog, only with consent: the library is not part of the page bundles.
 * Returns whether commands are accepted from now on.
 */
export function ensurePostHogBrowserInit(isAnalyticsEnabled: boolean) {
  if (!hasPostHogBrowserKey() || !isAnalyticsEnabled) return false;

  if (!client && !loading) {
    loading = loadPostHog()
      .catch(() => {
        // Blocked or offline: analytics must not break the UI, the next event tries again.
        queue = [];
      })
      .finally(() => {
        loading = null;
      });
  }

  return true;
}

const browserClient = {
  capture(eventName: string, properties?: PostHogProperties) {
    const timestamp = new Date();
    run((posthog) => posthog.capture(eventName, properties, { timestamp }));
  },
  identify(userId: string, properties?: PostHogProperties) {
    run((posthog) => posthog.identify(userId, properties));
  },
  reset() {
    run((posthog) => posthog.reset());
  },
  opt_in_capturing() {
    run((posthog) => posthog.opt_in_capturing());
  },
  opt_out_capturing() {
    // Nothing queued before a refusal may leave the browser.
    queue = [];
    run((posthog) => posthog.opt_out_capturing());
  },
};

/** The few PostHog calls the app uses, safe to make while the library is still loading. */
export function getPostHogBrowserClient() {
  return browserClient;
}

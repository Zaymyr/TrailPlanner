/** Timings shared by the Instagram and Facebook steps of the publishing state machine. */

export const CLAIM_LEASE_MS = 90_000;
/** Meta suggests checking a container about once a minute. */
export const POLL_INTERVAL_MS = 60_000;
export const RATE_LIMIT_BACKOFF_MS = 15 * 60_000;
export const QUOTA_BACKOFF_MS = 30 * 60_000;
export const TRANSIENT_BACKOFF_MS = 2 * 60_000;
export const MAX_TRANSIENT_ATTEMPTS = 8;
/** Containers expire after 24 h; a publication never lasts longer. */
export const CONTAINER_LIFETIME_MS = 24 * 60 * 60_000;
export const PUBLISHING_DEADLINE_MS = 24 * 60 * 60_000;

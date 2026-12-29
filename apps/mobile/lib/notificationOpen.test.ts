import type { NotificationResponse } from 'expo-notifications';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => new Map<string, string>());
vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => void store.set(key, value),
  },
}));

import {
  claimNotificationOpen,
  clearPendingNotificationHref,
  NOTIFICATION_OPEN_STORAGE_KEY,
  NOTIFICATION_TARGET_MAX_AGE_MS,
  parseNotificationOpen,
  readPendingNotificationHref,
} from './notificationOpen';

const NOW = 1_800_000_000_000;
const HREF = '/(app)/catalog?eventId=abc&sheet=next-race';

function response(data: Record<string, unknown> | null, identifier = 'n1') {
  return {
    actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
    notification: { date: 42, request: { identifier, content: { data } } },
  } as unknown as NotificationResponse;
}

describe('notification open', () => {
  beforeEach(() => store.clear());

  it('reads the target and only the known reminder kinds', () => {
    expect(parseNotificationOpen(response({ href: HREF, kind: 'next-race' }))).toMatchObject({
      href: HREF,
      reminderKind: 'next-race',
    });
    expect(parseNotificationOpen(response({ href: 3, kind: 'free text' }))).toMatchObject({
      href: undefined,
      reminderKind: undefined,
    });
    expect(parseNotificationOpen(response(null)).href).toBeUndefined();
  });

  it('keeps the target across a reload and handles the same tap once', async () => {
    const open = parseNotificationOpen(response({ href: HREF }));
    expect(await claimNotificationOpen(open, NOW)).toBe(true);
    // The app reloads here: the tap may be delivered again, the target is still to be shown.
    expect(await claimNotificationOpen(open, NOW + 5_000)).toBe(false);
    expect(await readPendingNotificationHref(NOW + 5_000)).toBe(HREF);

    await clearPendingNotificationHref();
    expect(await readPendingNotificationHref(NOW + 6_000)).toBeNull();
    expect(await claimNotificationOpen(open, NOW + 6_000)).toBe(false);
  });

  it('replaces the target with the one of a newer tap', async () => {
    await claimNotificationOpen(parseNotificationOpen(response({ href: HREF })), NOW);
    expect(await claimNotificationOpen(parseNotificationOpen(response({ href: '/(app)/plans' }, 'n2')), NOW)).toBe(true);
    expect(await readPendingNotificationHref(NOW)).toBe('/(app)/plans');
  });

  it('forgets an old target and survives a damaged copy', async () => {
    await claimNotificationOpen(parseNotificationOpen(response({ href: HREF })), NOW);
    expect(await readPendingNotificationHref(NOW + NOTIFICATION_TARGET_MAX_AGE_MS + 1)).toBeNull();
    store.set(NOTIFICATION_OPEN_STORAGE_KEY, '{');
    expect(await readPendingNotificationHref(NOW)).toBeNull();
  });
});

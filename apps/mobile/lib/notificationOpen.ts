import AsyncStorage from '@react-native-async-storage/async-storage';
import type { NotificationResponse } from 'expo-notifications';

/**
 * A tap that starts the app arrives before any screen or listener is ready, and a startup update may reload the
 * app before the target opens. The target is therefore kept on the device until the app can show it.
 */
export const NOTIFICATION_OPEN_STORAGE_KEY = 'pace.notificationOpen.v1';
/** Beyond this delay the runner has moved on: the screen no longer opens by itself. */
export const NOTIFICATION_TARGET_MAX_AGE_MS = 5 * 60 * 1000;

const REMINDER_KINDS = ['race-result', 'race-gear', 'race-fueling', 'next-race', 'season-ready', 'unfinished-plan'] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

export type NotificationOpen = {
  key: string;
  action: string;
  alertId?: string;
  href?: string;
  updateAction?: string;
  reminderKind?: ReminderKind;
};

type StoredNotificationOpen = { key: string; href: string | null; openedAt: number };

function readText(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

export function parseNotificationOpen(response: NotificationResponse): NotificationOpen {
  const { request, date } = response.notification;
  const data = (request.content.data ?? {}) as Record<string, unknown>;
  return {
    key: `${request.identifier}:${date}:${response.actionIdentifier}`,
    action: response.actionIdentifier,
    alertId: readText(data.alertId),
    href: readText(data.href),
    updateAction: readText(data.updateAction),
    reminderKind: REMINDER_KINDS.find((kind) => kind === data.kind),
  };
}

async function readStored(): Promise<StoredNotificationOpen | null> {
  try {
    const stored = JSON.parse((await AsyncStorage.getItem(NOTIFICATION_OPEN_STORAGE_KEY)) ?? 'null');
    if (typeof stored?.key !== 'string' || typeof stored.openedAt !== 'number') return null;
    return { key: stored.key, href: readText(stored.href) ?? null, openedAt: stored.openedAt };
  } catch {
    return null;
  }
}

async function writeStored(stored: StoredNotificationOpen): Promise<void> {
  try {
    await AsyncStorage.setItem(NOTIFICATION_OPEN_STORAGE_KEY, JSON.stringify(stored));
  } catch (error) {
    console.warn('Unable to keep the notification target.', error);
  }
}

/** `false` when this very tap was already handled, for example delivered again after a reload. */
export async function claimNotificationOpen(open: NotificationOpen, now = Date.now()): Promise<boolean> {
  if ((await readStored())?.key === open.key) return false;
  await writeStored({ key: open.key, href: open.href ?? null, openedAt: now });
  return true;
}

/** Target of a tap the app could not show before it was reloaded. */
export async function readPendingNotificationHref(now = Date.now()): Promise<string | null> {
  const stored = await readStored();
  if (!stored || now - stored.openedAt > NOTIFICATION_TARGET_MAX_AGE_MS) return null;
  return stored.href;
}

/** The target was shown: it must not open again, but the tap stays known. */
export async function clearPendingNotificationHref(): Promise<void> {
  const stored = await readStored();
  if (stored?.href) await writeStored({ ...stored, href: null });
}

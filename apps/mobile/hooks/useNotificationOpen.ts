import { useEffect, useState } from 'react';
import * as Updates from 'expo-updates';
import type { NotificationResponse } from 'expo-notifications';
import { useRouter } from 'expo-router';

import {
  claimNotificationOpen,
  clearPendingNotificationHref,
  parseNotificationOpen,
  readPendingNotificationHref,
} from '../lib/notificationOpen';
import { getNotificationsModule } from '../lib/notifications';
import { captureAnalyticsEvent } from '../lib/posthog';
import { respondToAlert } from '../lib/raceLiveSession';

const SNOOZE_OPTIONS_MINUTES = [5, 10, 15] as const;

/**
 * Handles every tap on a notification, including the one that starts the app: that one never reaches the listener
 * and is only found in `getLastNotificationResponse`. The target opens once `canNavigate` is true.
 */
export function useNotificationOpen(canNavigate: boolean) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    let subscription: { remove: () => void } | null = null;
    let cancelled = false;
    // The starting tap can reach the listener too: the second delivery must not wait for the stored key.
    const seenKeys = new Set<string>();

    const handleResponse = async (response: NotificationResponse, startedApp: boolean) => {
      const open = parseNotificationOpen(response);
      if (seenKeys.has(open.key)) return;
      seenKeys.add(open.key);
      if (!(await claimNotificationOpen(open))) return;

      let analyticsAction: 'opened' | 'confirmed' | 'skipped' | 'snoozed' = 'opened';
      let snoozeMinutes: number | undefined;
      if (open.alertId) {
        if (open.action === 'confirm') {
          await respondToAlert(open.alertId, 'confirmed');
          analyticsAction = 'confirmed';
        } else if (open.action === 'skip') {
          await respondToAlert(open.alertId, 'skipped');
          analyticsAction = 'skipped';
        } else if (open.action.startsWith('snooze_')) {
          const minutes = parseInt(open.action.replace('snooze_', ''), 10);
          if (SNOOZE_OPTIONS_MINUTES.includes(minutes as 5 | 10 | 15)) {
            await respondToAlert(open.alertId, 'snoozed', minutes);
            analyticsAction = 'snoozed';
            snoozeMinutes = minutes;
          }
        }
      }

      captureAnalyticsEvent('push notification opened', {
        notification_kind: open.alertId
          ? 'race_alert'
          : open.updateAction === 'reload'
            ? 'app_update'
            : open.href
              ? 'navigation'
              : 'unknown',
        reminder_kind: open.reminderKind,
        started_app: startedApp,
        action: analyticsAction,
        snooze_minutes: snoozeMinutes,
      });

      if (open.updateAction === 'reload') {
        // An app that has just started already looks for its update.
        if (!startedApp) await Updates.reloadAsync();
        return;
      }
      if (open.href && !cancelled) setPendingHref(open.href);
    };

    void getNotificationsModule().then(async (Notifications) => {
      if (!Notifications || cancelled) return;

      subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        void handleResponse(response, false);
      });

      const startingResponse = Notifications.getLastNotificationResponse();
      if (startingResponse) {
        Notifications.clearLastNotificationResponse();
        await handleResponse(startingResponse, true);
      }
      const storedHref = await readPendingNotificationHref();
      if (storedHref && !cancelled) setPendingHref((current) => current ?? storedHref);
    }).catch((error) => console.warn('Unable to read the opened notification.', error));

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, []);

  useEffect(() => {
    if (!pendingHref || !canNavigate) return;
    setPendingHref(null);
    void clearPendingNotificationHref();
    router.push(pendingHref as never);
  }, [canNavigate, pendingHref, router]);
}

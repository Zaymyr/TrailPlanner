import { useCallback } from 'react';

import {
  showGuestAccountPrompt,
  type GuestAccountPromptRequest,
  type GuestAccountPromptSource,
} from '../lib/guestAccountPrompt';
import { captureAnalyticsEvent } from '../lib/posthog';

export type { GuestAccountPromptSource };

/**
 * Opens the branded guest account sheet (hosted once in the root layout).
 * `onDismiss` is optional and only runs when the guest leaves without choosing an account action.
 */
export function useGuestAccountPrompt() {
  return useCallback((request: GuestAccountPromptRequest) => {
    captureAnalyticsEvent('guest account prompt viewed', { source: request.source });
    showGuestAccountPrompt(request);
  }, []);
}

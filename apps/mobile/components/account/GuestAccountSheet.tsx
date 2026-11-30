import { colors, spacing } from '@pace-yourself/design-system';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { AccessibilityInfo, findNodeHandle, Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '../../constants/colors';
import {
  getGuestAccountPrompt,
  hideGuestAccountPrompt,
  subscribeGuestAccountPrompt,
  type GuestAccountPromptDismissMethod,
  type GuestAccountPromptRequest,
} from '../../lib/guestAccountPrompt';
import { useI18n } from '../../lib/i18n';
import { captureAnalyticsEvent } from '../../lib/posthog';
import { ActionButton } from '../themed/ActionButton';
import { SheetHeader } from '../themed/SheetHeader';
import { Text } from '../themed/Text';

/**
 * The branded account wall shown to guests (plan creation, legacy favorite gate).
 * Mounted once in the root layout; screens open it through `useGuestAccountPrompt`.
 * "Plus tard", the hardware back button and a tap on the backdrop all leave through
 * the same path: the sheet closes, `guest account prompt dismissed` is sent once and
 * the caller's `onDismiss` decides where the guest lands.
 */
export function GuestAccountSheetHost() {
  const request = useSyncExternalStore(subscribeGuestAccountPrompt, getGuestAccountPrompt, getGuestAccountPrompt);
  return request ? <GuestAccountSheet key={requestKey(request)} request={request} /> : null;
}

const requestKeys = new WeakMap<GuestAccountPromptRequest, number>();
let nextRequestKey = 0;
function requestKey(request: GuestAccountPromptRequest) {
  let key = requestKeys.get(request);
  if (key === undefined) {
    key = ++nextRequestKey;
    requestKeys.set(request, key);
  }
  return key;
}

function GuestAccountSheet({ request }: { request: GuestAccountPromptRequest }) {
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const settledRef = useRef(false);
  const titleRef = useRef<View>(null);
  const { source, title, message, onDismiss, onConvert } = request;

  useEffect(() => {
    // Screen readers start on the title rather than on the backdrop.
    const timer = setTimeout(() => {
      const node = titleRef.current ? findNodeHandle(titleRef.current) : null;
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    }, 250);
    return () => clearTimeout(timer);
  }, []);

  const dismiss = useCallback(
    (method: GuestAccountPromptDismissMethod) => {
      if (settledRef.current) return;
      settledRef.current = true;
      hideGuestAccountPrompt();
      captureAnalyticsEvent('guest account prompt dismissed', { source, method });
      onDismiss?.(method);
    },
    [onDismiss, source],
  );

  const startConversion = useCallback(
    (method: 'create_account' | 'sign_in') => {
      if (settledRef.current) return;
      settledRef.current = true;
      captureAnalyticsEvent('guest account conversion started', { source, method });
      // Cleared before navigating so the sheet never stays over the auth screens.
      hideGuestAccountPrompt();
      const destination = method === 'create_account' ? '/(auth)/signup' : '/(auth)/login';
      // The caller may store a resume intent first; a failure never blocks the sign-up.
      void Promise.resolve()
        .then(() => onConvert?.(method))
        .catch((caught) => console.warn('Unable to prepare the account conversion.', caught))
        .finally(() => router.push(destination));
    },
    [onConvert, router, source],
  );

  return (
    <Modal
      animationType="slide"
      onRequestClose={() => dismiss('back')}
      statusBarTranslucent
      transparent
      visible
    >
      <StatusBar style="dark" />
      <View style={styles.wrapper}>
        <Pressable
          accessibilityLabel={t.auth.sheetLater}
          accessibilityRole="button"
          onPress={() => dismiss('backdrop')}
          style={styles.backdrop}
          testID="guest-account-sheet-backdrop"
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing[4]) + spacing[2] }]}
          testID="guest-account-sheet"
        >
          <View ref={titleRef} accessible accessibilityLabel={title} accessibilityRole="header">
            <SheetHeader title={title} />
          </View>
          <Text tone="secondary" style={styles.message}>
            {message}
          </Text>
          <View style={styles.actions}>
            <ActionButton
              fullWidth
              onPress={() => startConversion('create_account')}
              size="lg"
              testID="guest-account-sheet-create"
            >
              {t.auth.sheetCreateAccount}
            </ActionButton>
            <ActionButton
              fullWidth
              onPress={() => startConversion('sign_in')}
              testID="guest-account-sheet-sign-in"
              variant="secondary"
            >
              {t.auth.sheetSignIn}
            </ActionButton>
            <ActionButton
              fullWidth
              onPress={() => dismiss('later')}
              testID="guest-account-sheet-later"
              variant="ghost"
            >
              {t.auth.sheetLater}
            </ActionButton>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: colors.border.subtle,
    paddingHorizontal: spacing[5],
    paddingTop: spacing[3],
    gap: spacing[4],
  },
  message: { fontSize: 15, lineHeight: 22 },
  actions: { gap: spacing[3] },
});

import { colors, spacing } from '@pace-yourself/design-system';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '../../constants/colors';
import { useI18n } from '../../lib/i18n';
import { fetchMarketingEmailConsent, saveMarketingEmailConsent } from '../../lib/marketingEmailConsent';
import { ActionButton } from '../themed/ActionButton';
import { SheetHeader } from '../themed/SheetHeader';
import { Text } from '../themed/Text';

/** Delay after the app becomes usable, so the sheet never lands on the first frame. */
const OPEN_DELAY_MS = 4000;

type EmailConsentPromptSheetProps = {
  /** Access token of an identified (non-anonymous) session, else null. */
  accessToken: string | null;
  /** The root layout is idle: no launch overlay, onboarding, announcement or other sheet. */
  eligible: boolean;
};

/**
 * One-time sheet asking an identified account that was never asked (Google / Apple sign-ups,
 * accounts created before the consent existed) whether it wants promos and deals by e-mail.
 * « Oui » and « Non merci » are saved server side; « Plus tard », the back button and the
 * backdrop only hide it until the next app launch.
 */
export function EmailConsentPromptSheet({ accessToken, eligible }: EmailConsentPromptSheetProps) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [failed, setFailed] = useState(false);
  // Checked once per launch and per account: « Plus tard » holds until the app restarts.
  const checkedTokenUserRef = useRef<string | null>(null);

  useEffect(() => {
    if (!accessToken || !eligible || checkedTokenUserRef.current === accessToken) return undefined;
    let cancelled = false;
    const timer = setTimeout(() => {
      checkedTokenUserRef.current = accessToken;
      void fetchMarketingEmailConsent(accessToken)
        .then((consent) => {
          if (!cancelled && !consent.prompted && !consent.optedIn) setVisible(true);
        })
        .catch(() => undefined);
    }, OPEN_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [accessToken, eligible]);

  const answer = useCallback(
    async (optedIn: boolean) => {
      if (!accessToken) return;
      setFailed(false);
      setSaving(true);
      try {
        await saveMarketingEmailConsent(accessToken, optedIn, 'mobile_prompt');
        if (optedIn) {
          setAccepted(true);
          setTimeout(() => setVisible(false), 2500);
        } else {
          setVisible(false);
        }
      } catch {
        setFailed(true);
      } finally {
        setSaving(false);
      }
    },
    [accessToken],
  );

  const later = useCallback(() => {
    if (!saving) setVisible(false);
  }, [saving]);

  if (!visible) return null;

  const title = accepted ? t.profile.emailConsentPromptAccepted : t.profile.emailConsentPromptTitle;

  return (
    <Modal animationType="slide" onRequestClose={later} statusBarTranslucent transparent visible>
      <StatusBar style="dark" />
      <View style={styles.wrapper}>
        <Pressable
          accessibilityLabel={t.profile.emailConsentPromptLater}
          accessibilityRole="button"
          onPress={later}
          style={styles.backdrop}
          testID="email-consent-prompt-backdrop"
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing[4]) + spacing[2] }]}
          testID="email-consent-prompt"
        >
          <Text style={styles.eyebrow}>{t.profile.emailConsentPromptEyebrow}</Text>
          <View accessible accessibilityLabel={title} accessibilityRole="header">
            <SheetHeader title={title} />
          </View>
          {accepted ? null : (
            <>
              <Text tone="secondary" style={styles.message}>
                {t.profile.emailConsentPromptBody}
              </Text>
              <Text tone="secondary" style={styles.footnote}>
                {t.profile.emailConsentPromptFootnote}
              </Text>
              {failed ? (
                <Text accessibilityLiveRegion="polite" style={styles.error}>
                  {t.profile.emailConsentError}
                </Text>
              ) : null}
              <View style={styles.actions}>
                <ActionButton
                  disabled={saving}
                  fullWidth
                  isLoading={saving}
                  onPress={() => void answer(true)}
                  size="lg"
                  testID="email-consent-prompt-accept"
                >
                  {t.profile.emailConsentPromptAccept}
                </ActionButton>
                <ActionButton
                  disabled={saving}
                  fullWidth
                  onPress={() => void answer(false)}
                  testID="email-consent-prompt-decline"
                  variant="secondary"
                >
                  {t.profile.emailConsentPromptDecline}
                </ActionButton>
                <ActionButton
                  disabled={saving}
                  fullWidth
                  onPress={later}
                  testID="email-consent-prompt-later"
                  variant="ghost"
                >
                  {t.profile.emailConsentPromptLater}
                </ActionButton>
              </View>
            </>
          )}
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
    gap: spacing[3],
  },
  eyebrow: {
    color: Colors.brandPrimary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  message: { fontSize: 15, lineHeight: 22 },
  footnote: { fontSize: 13, lineHeight: 18 },
  error: { color: Colors.danger, fontSize: 13 },
  actions: { gap: spacing[3], marginTop: spacing[2] },
});

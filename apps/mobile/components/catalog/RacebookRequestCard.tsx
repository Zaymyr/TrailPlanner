import Ionicons from '@expo/vector-icons/Ionicons';
import { Alert, Linking, Share, StyleSheet } from 'react-native';
import { Colors } from '../../constants/colors';
import { useI18n } from '../../lib/i18n';
import { captureAnalyticsEvent } from '../../lib/posthog';
import {
  buildRacebookRequestMailto,
  buildRacebookRequestMessage,
  getOrganizerContactEmail,
  getOrganizerContactPage,
  type RacebookRequestEvent,
} from '../../lib/racebookRequest';
import { Text } from '../themed/Text';
import { TopoCard } from '../themed/TopoCard';
import { TrailSignButton } from '../themed/TrailSignButton';

/**
 * Shown when no upcoming format of an event has a Livret coureur: prepares a
 * mail the runner sends to the organizer from their own mail app.
 */
export function RacebookRequestCard({ event }: { event: RacebookRequestEvent & { id: string } }) {
  const { t } = useI18n();
  const email = getOrganizerContactEmail(event.organizer_details);
  const contactPage = getOrganizerContactPage(event);

  function track(action: 'requested' | 'mail_opened' | 'text_shared' | 'site_opened') {
    captureAnalyticsEvent('racebook request clicked', {
      action,
      event_id: event.id,
      event_name: event.name,
      has_contact_email: email !== null,
    });
  }

  async function openMail() {
    const message = buildRacebookRequestMessage(event, {
      subject: t.catalog.racebookRequestMailSubject,
      body: t.catalog.racebookRequestMailBody,
    });
    try {
      await Linking.openURL(buildRacebookRequestMailto(email, message));
      track('mail_opened');
    } catch {
      // No mail app configured: hand the same text to the share sheet.
      try {
        const recipient = email ? `${email}\n\n` : '';
        const result = await Share.share(
          { title: message.subject, message: `${recipient}${message.subject}\n\n${message.body}` },
          { subject: message.subject },
        );
        if (result.action === Share.sharedAction) track('text_shared');
      } catch {
        Alert.alert(t.common.error, t.catalog.racebookRequestMailFailed);
      }
    }
  }

  function openContactPage(url: string) {
    Linking.openURL(url)
      .then(() => track('site_opened'))
      .catch(() => Alert.alert(t.common.error, t.catalog.racebookRequestSiteFailed));
  }

  function handlePress() {
    track('requested');
    if (email) {
      void openMail();
      return;
    }
    Alert.alert(
      t.catalog.racebookRequestNoEmailTitle,
      contactPage ? t.catalog.racebookRequestNoEmailBody : t.catalog.racebookRequestNoEmailNoSiteBody,
      [
        { text: t.common.cancel, style: 'cancel' },
        ...(contactPage
          ? [{ text: t.catalog.racebookRequestOpenSite, onPress: () => openContactPage(contactPage) }]
          : []),
        { text: t.catalog.racebookRequestPrepareMail, onPress: () => { void openMail(); } },
      ],
    );
  }

  return (
    <TopoCard style={styles.card} surface="cream" testID="catalog-racebook-request">
      <Text style={styles.body}>{t.catalog.racebookRequestBody}</Text>
      <TrailSignButton
        icon={<Ionicons color={Colors.brandPrimary} name="mail-outline" size={16} />}
        label={t.catalog.racebookRequestCta}
        onPress={handlePress}
        style={styles.button}
        variant="soft"
      />
    </TopoCard>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10, padding: 14 },
  body: { color: Colors.textSecondary, fontSize: 14, lineHeight: 19 },
  button: { alignSelf: 'flex-start' },
});

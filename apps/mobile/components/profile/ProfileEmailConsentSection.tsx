import { memo, useCallback, useEffect, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { Card } from '../themed/Card';
import { Text } from '../themed/Text';
import { Colors } from '../../constants/colors';
import {
  fetchMarketingEmailConsent,
  saveMarketingEmailConsent,
  type MarketingEmailConsent,
} from '../../lib/marketingEmailConsent';
import { supabase } from '../../lib/supabase';

type ProfileEmailConsentSectionProps = {
  copy: {
    title: string;
    label: string;
    body: string;
    since: string;
    error: string;
  };
  locale: string;
};

async function currentAccessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Opt-in / withdrawal of marketing e-mails (updates, partnerships), saved on toggle. Identified accounts only. */
function ProfileEmailConsentSectionComponent({ copy, locale }: ProfileEmailConsentSectionProps) {
  const [consent, setConsent] = useState<MarketingEmailConsent | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const token = await currentAccessToken();
        if (!token) throw new Error('Missing session');
        const loaded = await fetchMarketingEmailConsent(token);
        if (!cancelled) setConsent(loaded);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleChange = useCallback(async (optedIn: boolean) => {
    setFailed(false);
    setSaving(true);
    setConsent((current) => (current ? { ...current, optedIn } : current));
    try {
      const token = await currentAccessToken();
      if (!token) throw new Error('Missing session');
      setConsent(await saveMarketingEmailConsent(token, optedIn));
    } catch {
      setConsent((current) => (current ? { ...current, optedIn: !optedIn } : current));
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }, []);

  const since =
    consent?.optedIn && consent.optedInAt && !saving
      ? copy.since.replace(
          '{date}',
          new Date(consent.optedInAt).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          }),
        )
      : null;

  return (
    <Card style={styles.card} variationKey="profile-email-consent">
      <Text style={styles.title}>{copy.title}</Text>
      <View style={styles.row}>
        <View style={styles.texts}>
          <Text style={styles.label}>{copy.label}</Text>
          <Text style={styles.body}>{copy.body}</Text>
          {since ? <Text style={styles.body}>{since}</Text> : null}
        </View>
        <Switch
          accessibilityLabel={copy.label}
          disabled={!consent || saving}
          onValueChange={(value) => void handleChange(value)}
          testID="profile-email-consent-switch"
          thumbColor={Colors.surface}
          trackColor={{ false: Colors.border, true: Colors.brandPrimary }}
          value={consent?.optedIn === true}
        />
      </View>
      {failed ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {copy.error}
        </Text>
      ) : null}
    </Card>
  );
}

export const ProfileEmailConsentSection = memo(ProfileEmailConsentSectionComponent);

const styles = StyleSheet.create({
  card: {
    gap: 14,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  texts: {
    flex: 1,
    gap: 4,
  },
  label: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  body: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  error: {
    color: Colors.danger,
    fontSize: 13,
  },
});

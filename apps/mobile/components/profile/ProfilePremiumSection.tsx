import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ActionButton } from '../themed/ActionButton';
import { Card } from '../themed/Card';
import { StatusPill } from '../themed/StatusPill';
import { Text } from '../themed/Text';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Colors } from '../../constants/colors';

type PremiumBadge = {
  tone: 'premium' | 'trial' | 'free';
  label: string;
};

type PremiumInfoCard = {
  id: string;
  title: string;
  body: string;
  meta?: string | null;
};

type ProfilePremiumSectionProps = {
  badges: PremiumBadge[];
  billingActionBusy?: boolean;
  /** Why the store price is not shown (price is never invented). */
  purchaseNotice?: string | null;
  /** Single-race offer line, shown only when the store returned its price. */
  courseHint?: string | null;
  /** Auto-renewal disclosure shown next to the price. */
  renewalDisclosure?: string | null;
  canManageSubscription?: boolean;
  infoCards: PremiumInfoCard[];
  isPurchasing?: boolean;
  isRestoring?: boolean;
  manageSubscriptionLabel: string;
  offerDuration?: string | null;
  offerPrice?: string | null;
  offerTitle?: string | null;
  onOpenPrivacyPolicy?: () => void;
  onOpenTermsOfUse?: () => void;
  onManageSubscription: () => void;
  onRestorePurchases: () => void;
  onUpgrade: () => void;
  privacyPolicyLabel?: string;
  premiumBenefits: string[];
  premiumBenefitsTitle: string;
  restorePurchasesLabel: string;
  showPremiumBenefits?: boolean;
  showRestorePurchases?: boolean;
  showUpgradeAction?: boolean;
  subscriptionHint?: string | null;
  subscriptionLabel: string;
  termsOfUseLabel?: string;
  upgradeLabel: string;
};

const BADGE_TONES = {
  premium: 'brand',
  trial: 'warning',
  free: 'neutral',
} as const;

function ProfilePremiumSectionComponent({
  badges,
  billingActionBusy = false,
  purchaseNotice,
  courseHint,
  renewalDisclosure,
  canManageSubscription = false,
  infoCards,
  isPurchasing = false,
  isRestoring = false,
  manageSubscriptionLabel,
  offerDuration,
  offerPrice,
  offerTitle,
  onOpenPrivacyPolicy,
  onOpenTermsOfUse,
  onManageSubscription,
  onRestorePurchases,
  onUpgrade,
  privacyPolicyLabel,
  premiumBenefits,
  premiumBenefitsTitle,
  restorePurchasesLabel,
  showPremiumBenefits = false,
  showRestorePurchases = false,
  showUpgradeAction = false,
  subscriptionHint,
  subscriptionLabel,
  termsOfUseLabel,
  upgradeLabel,
}: ProfilePremiumSectionProps) {
  const showOfferDetails = showUpgradeAction && Boolean(offerTitle || offerDuration || offerPrice);
  const showLegalButtons =
    Boolean(privacyPolicyLabel && onOpenPrivacyPolicy) || Boolean(termsOfUseLabel && onOpenTermsOfUse);

  return (
    <Card style={styles.card} variationKey="profile-premium">
      <View style={styles.headerRow}>
        <Text style={styles.headerLabel}>{subscriptionLabel}</Text>
        <View style={styles.badgesRow}>
          {badges.map((badge) => (
            <StatusPill key={`${badge.tone}-${badge.label}`} label={badge.label} tone={BADGE_TONES[badge.tone]} />
          ))}
        </View>
      </View>

      {infoCards.map((infoCard) => (
        <View key={infoCard.id} style={styles.infoCard}>
          <Text style={styles.infoCardTitle}>{infoCard.title}</Text>
          <Text style={styles.infoCardBody}>{infoCard.body}</Text>
          {infoCard.meta ? <Text style={styles.infoCardMeta}>{infoCard.meta}</Text> : null}
        </View>
      ))}

      {showOfferDetails ? (
        <View style={styles.offerCard}>
          {offerTitle ? <Text style={styles.offerTitle}>{offerTitle}</Text> : null}
          {offerDuration ? <Text style={styles.offerText}>{offerDuration}</Text> : null}
          {offerPrice ? <Text style={styles.offerText}>{offerPrice}</Text> : null}
        </View>
      ) : null}

      {showPremiumBenefits ? (
        <View style={styles.benefitsCard}>
          <Text style={styles.benefitsTitle}>{premiumBenefitsTitle}</Text>
          {premiumBenefits.map((benefit) => (
            <View key={benefit} style={styles.benefitRow}>
              <Ionicons name="checkmark-circle" size={16} color={Colors.brandPrimary} />
              <Text style={styles.benefitText}>{benefit}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {showUpgradeAction ? (
        <ActionButton
          disabled={billingActionBusy}
          fullWidth
          isLoading={isPurchasing}
          onPress={onUpgrade}
          variant="primary"
        >
          {upgradeLabel}
        </ActionButton>
      ) : null}

      {showUpgradeAction && courseHint ? <Text style={styles.courseHint}>{courseHint}</Text> : null}
      {showUpgradeAction && purchaseNotice ? (
        <Text accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.purchaseNotice}>
          {purchaseNotice}
        </Text>
      ) : null}
      {showUpgradeAction && renewalDisclosure ? (
        <Text style={styles.renewalDisclosure}>{renewalDisclosure}</Text>
      ) : null}

      {showLegalButtons ? (
        <View style={styles.legalButtonsRow}>
          {privacyPolicyLabel && onOpenPrivacyPolicy ? (
            <Pressable
              accessibilityRole="link"
              disabled={billingActionBusy}
              hitSlop={8}
              onPress={onOpenPrivacyPolicy}
            >
              <Text style={styles.legalLink}>{privacyPolicyLabel}</Text>
            </Pressable>
          ) : null}

          {termsOfUseLabel && onOpenTermsOfUse ? (
            <Pressable
              accessibilityRole="link"
              disabled={billingActionBusy}
              hitSlop={8}
              onPress={onOpenTermsOfUse}
            >
              <Text style={styles.legalLink}>{termsOfUseLabel}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {subscriptionHint ? <Text style={styles.subscriptionHint}>{subscriptionHint}</Text> : null}

      {canManageSubscription ? (
        <ActionButton disabled={billingActionBusy} fullWidth onPress={onManageSubscription} variant="secondary">
          {manageSubscriptionLabel}
        </ActionButton>
      ) : null}

      {showRestorePurchases ? (
        <ActionButton
          disabled={billingActionBusy}
          isLoading={isRestoring}
          onPress={onRestorePurchases}
          style={styles.restoreButton}
          variant="ghost"
        >
          {restorePurchasesLabel}
        </ActionButton>
      ) : null}
    </Card>
  );
}

export const ProfilePremiumSection = memo(ProfilePremiumSectionComponent);

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLabel: {
    flex: 1,
    color: Colors.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
  },
  infoCard: {
    gap: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSecondary,
    padding: 14,
  },
  infoCardTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  infoCardBody: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  infoCardMeta: {
    color: Colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  offerCard: {
    gap: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.brandBorder,
    backgroundColor: Colors.brandSurface,
    padding: 14,
  },
  offerTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '800',
  },
  offerText: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  benefitsCard: {
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSecondary,
    padding: 14,
  },
  benefitsTitle: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  benefitText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  subscriptionHint: {
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  courseHint: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  purchaseNotice: {
    color: Colors.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  renewalDisclosure: {
    color: Colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
  },
  legalButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 16,
    rowGap: 6,
  },
  legalLink: {
    color: Colors.textMuted,
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  restoreButton: {
    alignSelf: 'center',
  },
});

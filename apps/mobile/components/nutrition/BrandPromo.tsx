import { Alert, Linking, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Colors } from '../../constants/colors';
import type { BrandPromo } from '../../lib/brandPromos';
import { ActionButton } from '../themed/ActionButton';
import { Text } from '../themed/Text';

export function openBrandSite(promo: BrandPromo) {
  void Linking.openURL(promo.url).catch(() => {
    Alert.alert('Lien indisponible', "Impossible d'ouvrir le site de la marque pour le moment.");
  });
}

/** Short proposal (catalog): shows the code and offers to open the brand website. */
export function showBrandPromoPrompt(promo: BrandPromo) {
  const discount = promo.discountLabel ? ` (${promo.discountLabel})` : '';
  const details = promo.description ? `\n${promo.description}` : '';
  Alert.alert(
    `Code promo ${promo.brand}`,
    `Utilise le code ${promo.code}${discount} sur le site de la marque.${details}`,
    [
      { text: 'Plus tard', style: 'cancel' },
      { text: 'Aller sur le site', onPress: () => openBrandSite(promo) },
    ],
  );
}

/** Small « % » corner badge on a product picture. */
export function PromoCornerBadge({ size = 'small', style }: { size?: 'small' | 'large'; style?: StyleProp<ViewStyle> }) {
  const large = size === 'large';
  return (
    <View
      accessibilityLabel="Code promo disponible"
      accessible
      style={[styles.cornerBadge, large ? styles.cornerBadgeLarge : null, style]}
    >
      <Text style={[styles.cornerBadgeText, large ? styles.cornerBadgeTextLarge : null]}>%</Text>
    </View>
  );
}

/** Pressable promo pill (catalog brand header). */
export function PromoPill({ promo }: { promo: BrandPromo }) {
  return (
    <Pressable
      accessibilityLabel={`Code promo ${promo.brand}`}
      accessibilityRole="button"
      hitSlop={8}
      onPress={() => showBrandPromoPrompt(promo)}
      style={styles.pill}
    >
      <Text style={styles.pillText}>{promo.discountLabel ? `% ${promo.discountLabel}` : '% Code promo'}</Text>
    </Pressable>
  );
}

/** Product sheet block: brand link, code (selectable to copy) and website action. */
export function BrandPromoCard({ promo }: { promo: BrandPromo }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <PromoCornerBadge size="large" style={styles.cardIcon} />
        <View style={styles.cardHeaderText}>
          <Text style={styles.cardTitle}>
            Code promo {promo.brand}
            {promo.discountLabel ? <Text style={styles.cardDiscount}>  {promo.discountLabel}</Text> : null}
          </Text>
          {promo.description ? <Text style={styles.cardDescription}>{promo.description}</Text> : null}
        </View>
      </View>
      <View style={styles.codeBox}>
        <Text selectable style={styles.codeText}>
          {promo.code}
        </Text>
        <Text style={styles.codeHint}>Appui long pour copier</Text>
      </View>
      <ActionButton onPress={() => openBrandSite(promo)}>Utiliser le code sur le site</ActionButton>
    </View>
  );
}

/** Brand name rendered as a link to the brand website. */
export function BrandLink({ promo, label }: { promo: BrandPromo; label: string }) {
  return (
    <Pressable
      accessibilityHint="Ouvre le site de la marque"
      accessibilityRole="link"
      hitSlop={6}
      onPress={() => openBrandSite(promo)}
      style={styles.brandLink}
    >
      <Text style={styles.brandLinkText}>{label}</Text>
      <Ionicons color={Colors.brandPrimary} name="open-outline" size={14} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cornerBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.warning,
  },
  cornerBadgeLarge: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  cornerBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 13,
  },
  cornerBadgeTextLarge: {
    fontSize: 15,
    lineHeight: 18,
  },
  pill: {
    minHeight: 24,
    paddingHorizontal: 8,
    borderRadius: 999,
    justifyContent: 'center',
    backgroundColor: Colors.warningSurface,
    borderWidth: 1,
    borderColor: Colors.warning,
  },
  pillText: {
    color: Colors.warning,
    fontSize: 11,
    fontWeight: '800',
  },
  card: {
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.warning,
    backgroundColor: Colors.warningSurface,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardIcon: {
    flexShrink: 0,
  },
  cardHeaderText: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  cardDiscount: {
    color: Colors.warning,
    fontWeight: '800',
  },
  cardDescription: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  codeBox: {
    alignItems: 'center',
    gap: 2,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.warning,
    backgroundColor: Colors.surface,
  },
  codeText: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: Colors.textPrimary,
  },
  codeHint: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  brandLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    minHeight: 28,
  },
  brandLinkText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.brandPrimary,
    textDecorationLine: 'underline',
  },
});

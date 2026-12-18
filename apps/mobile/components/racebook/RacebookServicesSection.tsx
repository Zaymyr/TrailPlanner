import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { Colors } from '../../constants/colors';
import { Card } from '../themed/Card';
import { DataText } from '../themed/DataText';
import { DetailSheet, DetailSheetNote, DetailSheetRow, useDetailSheetItem } from '../themed/DetailSheet';
import { Text } from '../themed/Text';
import { useI18n } from '../../lib/i18n';
import { formatDistance } from '../../lib/displayFormat';

export type RacebookServiceCategory = 'restaurant' | 'accommodation' | 'recovery' | 'other';

export type RacebookServiceItem = {
  id: string;
  category: RacebookServiceCategory;
  name: string;
  description: string | null;
  address: string | null;
  distanceKm: number | null;
  directionsUrl: string | null;
  websiteUrl: string | null;
  phoneUrl: string | null;
};

export type RacebookLegacyServiceSection = {
  key: string;
  title: string;
  value: string;
};

export type RacebookPartnerLink = {
  partnerKey: 'booking' | 'decathlon';
  url: string;
  isAffiliate: boolean;
};

export type RacebookServicesCopy = {
  emptyMessage: string;
  directionsLabel: string;
  websiteLabel: string;
  callLabel: string;
  partnerLinksTitle: string;
  affiliateDisclosure: string;
  partnerLinks: Record<RacebookPartnerLink['partnerKey'], {
    title: string;
    description: string;
    actionLabel: string;
  }>;
  categoryTitles: Record<RacebookServiceCategory, string>;
};

type RacebookServicesSectionProps = {
  services: RacebookServiceItem[];
  legacySections?: RacebookLegacyServiceSection[];
  partnerLinks?: RacebookPartnerLink[];
  /** Logos of organizer partners replacing a default affiliate card. */
  partnerLogoUrls?: Partial<Record<RacebookPartnerLink['partnerKey'], string>>;
  copy: RacebookServicesCopy;
  onOpenUrl: (url: string, action: 'directions' | 'website' | 'phone', service: RacebookServiceItem) => void;
  onOpenPartnerLink: (link: RacebookPartnerLink) => void;
};

const categoryOrder: RacebookServiceCategory[] = ['restaurant', 'accommodation', 'recovery', 'other'];

const categoryIcons: Record<RacebookServiceCategory, keyof typeof Ionicons.glyphMap> = {
  restaurant: 'restaurant-outline',
  accommodation: 'bed-outline',
  recovery: 'heart-outline',
  other: 'information-circle-outline',
};

function ServiceAction({
  action,
  icon,
  label,
  service,
  url,
  onOpenUrl,
  showLabel = false,
}: {
  action: 'directions' | 'website' | 'phone';
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  service: RacebookServiceItem;
  url: string;
  onOpenUrl: RacebookServicesSectionProps['onOpenUrl'];
  /** Labelled button (detail sheet footer) instead of the compact icon of the list. */
  showLabel?: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={`${label} - ${service.name}`}
      accessibilityRole="link"
      hitSlop={4}
      onPress={() => onOpenUrl(url, action, service)}
      style={({ pressed }) => [
        styles.action,
        showLabel ? styles.actionLabelled : null,
        styles.actionBrand,
        pressed ? styles.actionPressed : null,
      ]}
    >
      <Ionicons color={Colors.brandPrimary} name={icon} size={19} />
      {showLabel ? <Text numberOfLines={1} style={styles.actionLabel}>{label}</Text> : null}
    </Pressable>
  );
}

/** Directions, website and call actions of a service: icons in the list, labelled buttons in the detail sheet. */
function ServiceActions({
  service,
  copy,
  onOpenUrl,
  showLabel = false,
}: {
  service: RacebookServiceItem;
  copy: RacebookServicesCopy;
  onOpenUrl: RacebookServicesSectionProps['onOpenUrl'];
  showLabel?: boolean;
}) {
  return (
    <>
      {service.directionsUrl ? (
        <ServiceAction
          action="directions"
          icon="navigate-outline"
          label={copy.directionsLabel}
          service={service}
          showLabel={showLabel}
          url={service.directionsUrl}
          onOpenUrl={onOpenUrl}
        />
      ) : null}
      {service.websiteUrl ? (
        <ServiceAction
          action="website"
          icon="globe-outline"
          label={copy.websiteLabel}
          service={service}
          showLabel={showLabel}
          url={service.websiteUrl}
          onOpenUrl={onOpenUrl}
        />
      ) : null}
      {service.phoneUrl ? (
        <ServiceAction
          action="phone"
          icon="call-outline"
          label={copy.callLabel}
          service={service}
          showLabel={showLabel}
          url={service.phoneUrl}
          onOpenUrl={onOpenUrl}
        />
      ) : null}
    </>
  );
}

const hasServiceActions = (service: RacebookServiceItem) => Boolean(service.directionsUrl || service.websiteUrl || service.phoneUrl);

function ServiceRow({
  service,
  copy,
  onOpenUrl,
  onOpenDetail,
  showDivider,
  locale,
}: {
  service: RacebookServiceItem;
  copy: RacebookServicesCopy;
  onOpenUrl: RacebookServicesSectionProps['onOpenUrl'];
  onOpenDetail: (service: RacebookServiceItem) => void;
  showDivider: boolean;
  locale: 'fr' | 'en';
}) {
  const main = (
    <>
      <View style={styles.serviceHeading}>
        <Text numberOfLines={1} style={styles.serviceName}>{service.name}</Text>
        {service.distanceKm !== null ? (
          <DataText style={styles.distance}>{formatDistance(service.distanceKm, locale)}</DataText>
        ) : null}
        {service.description ? <Ionicons color={Colors.textMuted} name="chevron-forward" size={15} /> : null}
      </View>
      {service.address ? <Text numberOfLines={2} style={styles.address}>{service.address}</Text> : null}
      {service.description ? <Text numberOfLines={2} style={styles.description}>{service.description}</Text> : null}
    </>
  );

  return (
    <View style={[styles.serviceRow, showDivider ? styles.serviceRowDivider : null]}>
      {service.description ? (
        // Only a service with organizer free text opens the detail sheet: no empty sheet.
        <Pressable
          accessibilityRole="button"
          onPress={() => onOpenDetail(service)}
          style={({ pressed }) => [styles.serviceMain, pressed ? styles.actionPressed : null]}
        >
          {main}
        </Pressable>
      ) : (
        <View style={styles.serviceMain}>{main}</View>
      )}
      {hasServiceActions(service) ? (
        <View style={styles.actions}>
          <ServiceActions service={service} copy={copy} onOpenUrl={onOpenUrl} />
        </View>
      ) : null}
    </View>
  );
}

export function RacebookServicesSection({
  services,
  legacySections = [],
  partnerLinks = [],
  partnerLogoUrls = {},
  copy,
  onOpenUrl,
  onOpenPartnerLink,
}: RacebookServicesSectionProps) {
  const { locale } = useI18n();
  // One detail sheet for the whole section, never one Modal per row.
  const detail = useDetailSheetItem<RacebookServiceItem>();
  const detailService = detail.item;
  const groupedServices = categoryOrder.map((category) => ({
    category,
    services: services.filter((service) => service.category === category),
  })).filter((group) => group.services.length > 0);

  if (groupedServices.length === 0 && legacySections.length === 0 && partnerLinks.length === 0) {
    return (
      <Card style={styles.emptyCard}>
        <Text style={styles.emptyText}>{copy.emptyMessage}</Text>
      </Card>
    );
  }

  return (
    <View style={styles.container}>
      {groupedServices.map((group) => (
        <Card key={group.category} style={styles.categoryCard}>
          <View style={styles.categoryHeader}>
            <View style={[styles.categoryIcon, { backgroundColor: Colors.brandSurface }]}>
              <Ionicons color={Colors.brandPrimary} name={categoryIcons[group.category]} size={18} />
            </View>
            <Text style={styles.categoryTitle}>{copy.categoryTitles[group.category]}</Text>
          </View>
          <View>
            {group.services.map((service, index) => (
                <ServiceRow
                key={service.id}
                service={service}
                copy={copy}
                onOpenUrl={onOpenUrl}
                onOpenDetail={detail.open}
                showDivider={index > 0}
                  locale={locale}
              />
            ))}
          </View>
        </Card>
      ))}

      {legacySections.length > 0 ? (
        <Card style={styles.legacySections}>
          {legacySections.map((section, index) => (
            <View key={section.key} style={[styles.legacySection, index > 0 ? styles.legacySectionDivider : null]}>
              <Text style={styles.legacyTitle}>{section.title}</Text>
              <Text style={styles.legacyValue}>{section.value}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {partnerLinks.length > 0 ? (
        <Card style={styles.partnerCard}>
          <Text style={styles.categoryTitle}>{copy.partnerLinksTitle}</Text>
          <View>
            {partnerLinks.map((link, index) => {
              const partnerCopy = copy.partnerLinks[link.partnerKey];
              const icon = link.partnerKey === 'booking' ? 'bed-outline' : 'bag-handle-outline';

              return (
                <Pressable
                  accessibilityLabel={`${partnerCopy.actionLabel} - ${partnerCopy.title}`}
                  accessibilityRole="link"
                  key={link.partnerKey}
                  onPress={() => onOpenPartnerLink(link)}
                  style={({ pressed }) => [
                    styles.partnerRow,
                    index > 0 ? styles.serviceRowDivider : null,
                    pressed ? styles.actionPressed : null,
                  ]}
                >
                  {partnerLogoUrls[link.partnerKey] ? (
                    <View style={styles.partnerLogoFrame}>
                      <Image accessibilityIgnoresInvertColors resizeMode="contain" source={{ uri: partnerLogoUrls[link.partnerKey] }} style={styles.partnerLogo} />
                    </View>
                  ) : (
                    <View style={[styles.partnerIcon, { backgroundColor: Colors.brandSurface }]}>
                      <Ionicons color={Colors.brandPrimary} name={icon} size={20} />
                    </View>
                  )}
                  <View style={styles.partnerContent}>
                    <Text style={styles.serviceName}>{partnerCopy.title}</Text>
                    <Text style={styles.description}>{partnerCopy.description}</Text>
                    <Text style={[styles.partnerAction, { color: Colors.brandPrimary }]}>
                      {partnerCopy.actionLabel}
                    </Text>
                  </View>
                  <Ionicons color={Colors.brandPrimary} name="chevron-forward" size={20} />
                </Pressable>
              );
            })}
          </View>
          {partnerLinks.some((link) => link.isAffiliate) ? (
            <Text style={styles.disclosure}>{copy.affiliateDisclosure}</Text>
          ) : null}
        </Card>
      ) : null}

      <DetailSheet
        footer={detailService && hasServiceActions(detailService) ? (
          <ServiceActions service={detailService} copy={copy} onOpenUrl={onOpenUrl} showLabel />
        ) : undefined}
        onClose={detail.close}
        subtitle={detailService ? copy.categoryTitles[detailService.category] : null}
        testID="racebook-service-detail-sheet"
        title={detailService?.name ?? ''}
        visible={detail.visible}
      >
        {detailService?.address ? <DetailSheetRow icon="location-outline" value={detailService.address} /> : null}
        {detailService && detailService.distanceKm !== null ? (
          <DetailSheetRow icon="resize-outline" value={formatDistance(detailService.distanceKm, locale)} />
        ) : null}
        {detailService?.description ? <DetailSheetNote>{detailService.description}</DetailSheetNote> : null}
      </DetailSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  emptyCard: { padding: 16 },
  emptyText: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },
  categoryCard: { gap: 10 },
  categoryHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  categoryIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  categoryTitle: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },
  serviceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 10 },
  serviceRowDivider: { borderTopWidth: 1, borderTopColor: Colors.border },
  serviceMain: { flex: 1, gap: 3 },
  serviceHeading: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  serviceName: { flex: 1, color: Colors.textPrimary, fontSize: 14, fontWeight: '700' },
  distance: { color: Colors.textSecondary, fontSize: 11, fontWeight: '700' },
  address: { color: Colors.textSecondary, fontSize: 12, lineHeight: 17 },
  description: { color: Colors.textSecondary, fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 4 },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1 },
  actionLabelled: { flexGrow: 1, flexBasis: 0, minWidth: 96, width: undefined, flexDirection: 'row', gap: 7, paddingHorizontal: 12 },
  actionLabel: { flexShrink: 1, color: Colors.brandPrimary, fontSize: 13, fontWeight: '700' },
  actionBrand: { backgroundColor: Colors.brandSurface, borderColor: Colors.brandBorder },
  actionPressed: { opacity: 0.7 },
  legacySections: { paddingVertical: 2 },
  legacySection: { gap: 4, paddingVertical: 12 },
  legacySectionDivider: { borderTopWidth: 1, borderTopColor: Colors.border },
  legacyTitle: { color: Colors.textPrimary, fontSize: 13, fontWeight: '700' },
  legacyValue: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },
  partnerCard: { gap: 8 },
  partnerRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  partnerIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  partnerContent: { flex: 1, gap: 2 },
  partnerLogoFrame: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.surface, padding: 4 },
  partnerLogo: { width: '100%', height: '100%' },
  partnerAction: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  disclosure: { color: Colors.textSecondary, fontSize: 11, lineHeight: 16, paddingTop: 2 },
});

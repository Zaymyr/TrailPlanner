import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Cote } from '../themed/Cote';
import { DataText } from '../themed/DataText';
import { StatusPill } from '../themed/StatusPill';
import { Text } from '../themed/Text';
import { TopoContourPattern } from '../themed/TopoContourPattern';
import { TrailSignButton } from '../themed/TrailSignButton';
import { HeartMark } from '../themed/trail/HeartMark';
import { Colors } from '../../constants/colors';
import {
  buildEventSeedProfile,
  formatCatalogEventDateRange,
  formatCatalogLocation,
  getCatalogFormatName,
  getEventDistanceBounds,
  getRaceShortLabel,
} from '../../lib/catalogGrouping';
import {
  CATALOG_FIGURES_LINE_HEIGHT,
  CATALOG_FIGURES_MIN_HEIGHT,
  CATALOG_META_LINE_HEIGHT,
  CATALOG_NAME_FONT_SIZE,
  CATALOG_NAME_LINE_HEIGHT,
  CATALOG_SUPPORT_LINE_HEIGHT,
  CATALOG_SUPPORT_MARGIN_TOP,
} from '../../lib/catalogRowLayout';
import { formatDistance, formatDistanceRange } from '../../lib/displayFormat';

export type RaceEventSummaryRace = {
  id: string;
  name: string;
  distance_km: number;
  elevation_gain_m: number | null;
  /** Used to print the span of a multi-day event; optional for callers without dates. */
  race_date?: string | null;
  thumbnail_url?: string | null;
};

export type RaceEventSummaryEvent<T extends RaceEventSummaryRace = RaceEventSummaryRace> = {
  id: string;
  name: string;
  location: string | null;
  race_date: string | null;
  thumbnail_url?: string | null;
  races: T[];
};

type RaceEventSummaryCardProps<T extends RaceEventSummaryRace> = {
  event: RaceEventSummaryEvent<T>;
  locale: 'fr' | 'en';
  viewFormatsLabel: string;
  singleFormatLabel: string;
  multipleFormatsLabel: string;
  chooseFormatHint: string;
  showChooseFormatHint?: boolean;
  favoriteLabel?: string;
  unfavoriteLabel?: string;
  isFavorite?: boolean;
  allowOptimisticFavoriteToggle?: boolean;
  hasNewUpdate?: boolean;
  /** Shown as a badge when at least one format has a published RaceBook. */
  racebookAvailableLabel?: string | null;
  /** Shown next to the RaceBook badge when the event is the Trail TST demo. */
  demoBadgeLabel?: string | null;
  /**
   * `catalog`: list presentation (seeded contour thumbnail, one compact mono line
   * instead of the format sign, no repeated format name). Default is unchanged.
   */
  variant?: 'default' | 'catalog';
  /** `catalog` only: title lines counted by `getCatalogCardLayout`, which also sets the row height. */
  nameLines?: 1 | 2;
  /** `catalog` only: distance to the town searched around, on the figures line so the height never changes. */
  proximityLabel?: string | null;
  /** Spoken form of `proximityLabel`. */
  proximityAccessibilityLabel?: string | null;
  onToggleFavorite?: () => void;
  onOpenFormats: () => void;
};

function formatEventDate(isoDate: string | null, locale: 'fr' | 'en'): string | null {
  if (!isoDate) return null;

  return new Date(isoDate).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).replace(/ /g, '\u00a0');
}

function getEventImageUrl(event: Pick<RaceEventSummaryEvent, 'thumbnail_url' | 'races'>): string | null {
  return event.thumbnail_url ?? event.races.find((race) => race.thumbnail_url)?.thumbnail_url ?? null;
}

function formatElevation(elevationGainM: number | null, locale: 'fr' | 'en') {
  if (elevationGainM === null) return locale === 'fr' ? 'D+ inconnu' : 'D+ unknown';
  return `D+ ${Math.round(elevationGainM)} m`;
}

function getEventDistanceRange(races: RaceEventSummaryRace[], locale: 'fr' | 'en') {
  // Unknown distances (stored as 0) are left out so they never read as "0–15 km".
  const bounds = getEventDistanceBounds(races);
  if (!bounds) return null;
  const minDistance = bounds.min;
  const maxDistance = bounds.max;

  // Whole kilometres in the list (13–185 km): the exact distances live in the format sheet.
  const min = Math.round(minDistance);
  const max = Math.round(maxDistance);
  if (min === max) return formatDistance(max, locale);
  return formatDistanceRange(min, max, locale);
}


/** "5 distances" -> cote 5 + DISTANCES; labels without a leading count stay whole. */
function splitCountLabel(label: string): { value: string; unit: string | null } {
  const match = /^(\d+)\s+(.+)$/u.exec(label.trim());
  return match ? { value: match[1], unit: match[2] } : { value: label, unit: null };
}

function RaceEventSummaryCardBase<T extends RaceEventSummaryRace>({
  event,
  locale,
  viewFormatsLabel,
  singleFormatLabel,
  multipleFormatsLabel,
  chooseFormatHint,
  showChooseFormatHint = true,
  favoriteLabel = 'Ajouter aux favoris',
  unfavoriteLabel = 'Retirer des favoris',
  isFavorite = false,
  allowOptimisticFavoriteToggle = false,
  hasNewUpdate = false,
  racebookAvailableLabel = null,
  demoBadgeLabel = null,
  variant = 'default',
  nameLines = 2,
  proximityLabel = null,
  proximityAccessibilityLabel = null,
  onToggleFavorite,
  onOpenFormats,
}: RaceEventSummaryCardProps<T>) {
  const favoriteScale = useRef(new Animated.Value(1)).current;
  const [displayedFavorite, setDisplayedFavorite] = useState(isFavorite);
  const eventImageUrl = getEventImageUrl(event);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const visibleEventImageUrl = eventImageUrl && eventImageUrl !== failedImageUrl ? eventImageUrl : null;
  // A multi-day event shows its span, matching the month section it is listed under.
  const dateStr = formatCatalogEventDateRange(event.races.map((race) => race.race_date), locale)
    ?? formatEventDate(event.race_date, locale);
  const locationLabel = formatCatalogLocation(event.location);
  const distanceRange = getEventDistanceRange(event.races, locale);
  const primaryRace = event.races[0] ?? null;
  const formatsLabel =
    event.races.length === 1
      ? singleFormatLabel
      : multipleFormatsLabel.replace('{count}', String(event.races.length));
  const formatsCote = splitCountLabel(formatsLabel);
  const isCatalogVariant = variant === 'catalog';
  const seedProfile = useMemo(
    () => (isCatalogVariant ? buildEventSeedProfile(String(event.id)) : null),
    [event.id, isCatalogVariant],
  );
  // Catalog list: a single format shows "30 km · D+ 1270 m" on the figures line and only
  // keeps its name below when the name says more than the distance.
  const catalogSingleName = isCatalogVariant ? getCatalogFormatName(event) : null;
  const catalogFiguresLine = isCatalogVariant
    ? (event.races.length === 1 && primaryRace
      ? [
        formatDistance(primaryRace.distance_km, locale),
        primaryRace.elevation_gain_m === null ? null : formatElevation(primaryRace.elevation_gain_m, locale),
      ].filter(Boolean).join(' · ')
      : [formatsLabel, distanceRange].filter(Boolean).join(' · '))
    : null;

  useEffect(() => {
    setDisplayedFavorite(isFavorite);
  }, [isFavorite]);

  const handleFavoritePress = () => {
    if (allowOptimisticFavoriteToggle) {
      setDisplayedFavorite((current) => !current);
    }
    // Reduce-motion is read on press rather than subscribed per card: a long
    // catalog would otherwise mount one accessibility listener per row.
    void AccessibilityInfo.isReduceMotionEnabled().then((reduceMotionEnabled) => {
      if (reduceMotionEnabled) return;
      favoriteScale.stopAnimation();
      Animated.sequence([
        Animated.spring(favoriteScale, {
          toValue: 1.28,
          speed: 28,
          bounciness: 8,
          useNativeDriver: true,
        }),
        Animated.spring(favoriteScale, {
          toValue: 1,
          speed: 24,
          bounciness: 6,
          useNativeDriver: true,
        }),
      ]).start();
    });
    onToggleFavorite?.();
  };

  return (
    <Pressable
      accessibilityLabel={[event.name, proximityAccessibilityLabel ?? proximityLabel, viewFormatsLabel].filter(Boolean).join('. ')}
      accessibilityRole="button"
      onPress={onOpenFormats}
      style={({ pressed }) => [styles.card, isCatalogVariant && styles.fill, pressed && styles.cardPressed]}
    >
      <View style={[styles.cardBody, isCatalogVariant && styles.fill]}>
      {visibleEventImageUrl ? <View style={styles.imageRail}>
          {/* Posters and logos stay whole (contain) over a blurred, veiled copy, so photos still fill the rail. */}
          <Image accessible={false} blurRadius={14} source={{ uri: visibleEventImageUrl }} style={styles.railImage} resizeMode="cover" resizeMethod="resize" />
          <View pointerEvents="none" style={styles.railVeil} />
          <Image source={{ uri: visibleEventImageUrl }} style={styles.railImage} resizeMode="contain" resizeMethod="resize" onError={() => setFailedImageUrl(visibleEventImageUrl)} />
      </View> : (
        // Events without an image (or with a broken one) keep the same rail so
        // every card in the list shares one layout.
        <View accessible={false} style={[styles.imageRail, styles.imagePlaceholder]} testID="race-event-image-placeholder">
          {seedProfile ? (
            // Catalog list: a contour seeded from the event id, so the cards without a photo
            // stop sharing one repeated sign.
            <TopoContourPattern color={Colors.brandPrimary} opacity={0.55} profile={seedProfile} />
          ) : (
            <Ionicons color={Colors.brandPrimary} name="trail-sign" size={24} />
          )}
        </View>
      )}

      <View style={styles.cardContent}>
        <View style={styles.header}>
          <View style={styles.headerText}>
          <View style={styles.nameRow}>
            <Text numberOfLines={nameLines} style={[styles.name, isCatalogVariant && styles.catalogName]}>
              {event.name}
            </Text>
            {hasNewUpdate ? (
              <StatusPill label="NEW" tone="brand" style={styles.newBadge} />
            ) : null}
            {/* Heart sits on the title line; negative margins keep its 44pt target without growing the row. */}
            {onToggleFavorite ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={displayedFavorite ? unfavoriteLabel : favoriteLabel}
                accessibilityState={{ selected: displayedFavorite }}
                hitSlop={6}
                onPress={(pressEvent) => {
                  pressEvent.stopPropagation();
                  handleFavoritePress();
                }}
                style={[styles.favoriteButton, displayedFavorite && styles.favoriteButtonActive]}
              >
                <Animated.View style={{ transform: [{ scale: favoriteScale }] }}>
                  <HeartMark filled={displayedFavorite} size={22} />
                </Animated.View>
              </Pressable>
            ) : null}
          </View>
          {racebookAvailableLabel || demoBadgeLabel ? (
            <View style={styles.badgeRow}>
              {racebookAvailableLabel ? (
                <View testID="race-event-racebook-badge">
                  <StatusPill label={racebookAvailableLabel} tone="brand" />
                </View>
              ) : null}
              {demoBadgeLabel ? (
                <View testID="race-event-demo-badge">
                  <StatusPill label={demoBadgeLabel} tone="neutral" />
                </View>
              ) : null}
            </View>
          ) : null}
          {locationLabel || dateStr ? (
            <View style={styles.metaRow}>
              {locationLabel ? <Text numberOfLines={1} style={[styles.meta, isCatalogVariant && styles.catalogMeta, styles.location]}>{locationLabel}</Text> : null}
              {locationLabel && dateStr ? <Text style={[styles.meta, isCatalogVariant && styles.catalogMeta]}>•</Text> : null}
              {dateStr ? <Text numberOfLines={1} style={[styles.meta, isCatalogVariant && styles.catalogMeta, styles.date]}>{dateStr}</Text> : null}
            </View>
          ) : null}
          </View>
        </View>

      {isCatalogVariant ? (
        // The whole card opens the formats: one compact mono line with a chevron replaces the sign.
        <View>
          <View style={styles.compactRow}>
            <DataText adjustsFontSizeToFit={Boolean(proximityLabel)} minimumFontScale={0.8} numberOfLines={1} size="sm" style={styles.compactLine} tone="brand" weight="semibold">
              {catalogFiguresLine}
            </DataText>
            {/* The distance takes the chevron's place: both would cut the figures on a narrow phone. */}
            {proximityLabel
              ? <Text numberOfLines={1} style={[styles.meta, styles.proximity]} weight="semibold">{proximityLabel}</Text>
              : <Ionicons color={Colors.brandPrimary} name="chevron-forward" size={16} />}
          </View>
          {catalogSingleName ? (
            <Text style={styles.supportText} numberOfLines={1}>{catalogSingleName}</Text>
          ) : null}
          {event.races.length > 1 && showChooseFormatHint ? (
            <Text style={styles.supportText} numberOfLines={2}>{chooseFormatHint}</Text>
          ) : null}
        </View>
      ) : (
      <View>
        {/* Count and range stacked on the left so the sign always fits on the right. */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryFigures}>
            <Cote accessibilityLabel={formatsLabel} size="xs" tone="primary" unit={formatsCote.unit} value={formatsCote.value} />
            {distanceRange ? <Cote size="xs" tone="secondary" value={distanceRange} /> : null}
          </View>
          {/* Opening the formats goes elsewhere: a direction sign, not a text link. */}
          <TrailSignButton
            label={viewFormatsLabel}
            onPress={(pressEvent) => {
              pressEvent.stopPropagation();
              onOpenFormats();
            }}
            style={styles.primaryAction}
            variant="soft"
            variationKey={String(event.id)}
          />
        </View>

        {primaryRace && (event.races.length === 1 || showChooseFormatHint) ? (
          <Text style={styles.supportText} numberOfLines={2}>
            {event.races.length === 1
              ? `${getRaceShortLabel(primaryRace.name, event.name)} • ${formatDistance(primaryRace.distance_km, locale)} • ${formatElevation(primaryRace.elevation_gain_m, locale)}`
              : chooseFormatHint}
          </Text>
        ) : null}

        </View>
      )}
      </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  // Catalog list: the row height is computed (`lib/catalogRowLayout.ts`), the card fills it.
  fill: {
    flex: 1,
  },
  catalogName: {
    lineHeight: CATALOG_NAME_LINE_HEIGHT,
  },
  catalogMeta: {
    lineHeight: CATALOG_META_LINE_HEIGHT,
  },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  cardPressed: {
    opacity: 0.82,
  },
  cardContent: {
    flex: 1,
    gap: 10,
    padding: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerText: {
    flex: 1,
    gap: 3,
  },
  name: {
    flexShrink: 1,
    fontSize: CATALOG_NAME_FONT_SIZE,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  nameRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 8,
  },
  newBadge: {
    alignSelf: 'center',
  },
  badgeRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
    // Breathing room before the location line below the wristband.
    marginBottom: 6,
  },
  compactRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
    minHeight: CATALOG_FIGURES_MIN_HEIGHT,
  },
  compactLine: {
    flexShrink: 1,
    lineHeight: CATALOG_FIGURES_LINE_HEIGHT,
  },
  proximity: {
    flexShrink: 0,
    marginLeft: 'auto',
  },
  meta: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  metaRow: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  location: {
    flex: 1,
    minWidth: 0,
  },
  // The date keeps its place: the location is the one that gives way.
  date: {
    flexShrink: 0,
  },
  imageRail: {
    width: 64,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: Colors.surfaceSecondary,
    borderRightWidth: 1,
    borderRightColor: Colors.border,
  },
  imagePlaceholder: {
    backgroundColor: Colors.brandSurface,
  },
  railImage: {
    ...StyleSheet.absoluteFillObject,
  },
  railVeil: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  favoriteButton: {
    marginLeft: 'auto',
    marginVertical: -10,
    marginRight: -10,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  favoriteButtonActive: {
    backgroundColor: 'transparent',
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 10,
  },
  summaryFigures: {
    flexShrink: 1,
    minWidth: 0,
    gap: 2,
  },
  supportText: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: CATALOG_SUPPORT_LINE_HEIGHT,
    marginTop: CATALOG_SUPPORT_MARGIN_TOP,
  },
  // Fixed-size sign: same footprint on every card whatever the figures beside it.
  primaryAction: {
    width: 172,
    flexShrink: 0,
  },
});

/** Memoized so scrolling a long catalog does not re-render rows whose props are unchanged. */
export const RaceEventSummaryCard = memo(RaceEventSummaryCardBase) as typeof RaceEventSummaryCardBase;

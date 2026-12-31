import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, spacing } from '@pace-yourself/design-system';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import type { RacePackController } from '../../hooks/useRacePack';
import { useI18n } from '../../lib/i18n';
import { formatProductDisplayName } from '../../lib/productDisplayName';
import { getRacePackCheckKey, type RacePackItem } from '../../lib/racePack';
import { formatDaysUntil } from '../season/seasonCopy';
import { ActionButton } from '../themed/ActionButton';
import { DataText } from '../themed/DataText';
import { DetailSheet } from '../themed/DetailSheet';
import { Heading } from '../themed/Heading';
import { Text } from '../themed/Text';
import { TopoCard } from '../themed/TopoCard';
import { StampMark } from '../themed/trail/StampMark';
import { FUEL_TYPE_LABELS } from './nutritionConstants';

/** Products drawn on the card; beyond, the last place counts the others. */
const MAX_THUMBS = 4;

type Props = {
  controller: RacePackController;
  view: 'favorites' | 'catalog';
  favoriteCount: number;
  onOpenDistribution: () => void;
  /** Opens "Ma saison" on the answer the quantities miss. */
  onAnswer: () => void;
  onShowQuantities: () => void;
};

/** « À emporter »: how many of each product to take for the next race of the season. */
export function RacePackCard({ controller, view, favoriteCount, onOpenDistribution, onAnswer, onShowQuantities }: Props) {
  const { t } = useI18n();
  const copy = t.nutrition;
  const [listOpen, setListOpen] = useState(false);
  const { race, pack, checkedKeys, saveFailed, toggleItem } = controller;
  if (!race) return null;

  const days = formatDaysUntil(race.date, t);
  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <Heading variant="h3">{copy.packTitle}</Heading>
        <Text size="sm" tone="brand" weight="bold">{days}</Text>
      </View>
      <Text numberOfLines={1} size="sm" tone="secondary">{race.title}</Text>
    </View>
  );
  const hasPlanProducts = pack?.source === 'plan';

  // Catalogue of a runner who starts without products: the card stays the same height while hearts
  // are touched, so the rows below never move under the finger.
  if (view === 'catalog') {
    if (hasPlanProducts) return null;
    const chosen = favoriteCount === 0
      ? copy.packNoneChosen
      : favoriteCount === 1 ? copy.packChosenOne : copy.packChosenMany.replace('{count}', String(favoriteCount));
    return (
      <TopoCard contours={false} style={styles.card} testID="race-pack-choose">
        {header}
        <Text size="sm">{copy.packChoose}</Text>
        <View style={styles.footer}>
          <Text size="sm" tone={favoriteCount > 0 ? 'primary' : 'secondary'} weight="semibold">{chosen}</Text>
          {favoriteCount > 0 ? (
            <Pressable accessibilityRole="button" hitSlop={12} onPress={onShowQuantities} style={styles.link} testID="race-pack-quantities">
              <Text size="sm" tone="brand" weight="bold">{copy.packSeeQuantities}</Text>
              <Ionicons color={colors.brand.forest} name="chevron-forward" size={18} />
            </Pressable>
          ) : null}
        </View>
      </TopoCard>
    );
  }

  if (race.missing) {
    if (favoriteCount === 0) return null;
    return (
      <TopoCard contours={false} style={styles.card} testID="race-pack-missing">
        {header}
        <Text size="sm">{race.missing === 'pace' ? copy.packNeedsPace : copy.packNeedsDistance}</Text>
        <ActionButton fullWidth onPress={onAnswer} testID="race-pack-answer" variant="outline">
          {race.missing === 'pace' ? t.season.estimate : t.season.chooseDistance}
        </ActionButton>
      </TopoCard>
    );
  }
  if (!pack) return null;

  const { items } = pack;
  const shown = items.length > MAX_THUMBS ? items.slice(0, MAX_THUMBS - 1) : items;
  const ready = items.filter((item) => checkedKeys.has(getRacePackCheckKey(item))).length;
  const readyLabel = copy.packReady.replace('{checked}', String(ready)).replace('{total}', String(items.length));
  const nameOf = (item: RacePackItem) => (item.product ? formatProductDisplayName(item.product.name) : copy.packUnknownProduct);
  const actionLabel = !hasPlanProducts
    ? copy.packSeeDistribution
    : ready === 0 ? copy.packSeeList : ready === items.length ? copy.packAllReady : readyLabel;

  return (
    <>
      <TopoCard
        accessibilityLabel={[
          copy.packTitle, race.title, days, ...items.map((item) => `${item.quantity} ${nameOf(item)}`), actionLabel,
        ].join(', ')}
        contours={false}
        onPress={hasPlanProducts ? () => setListOpen(true) : onOpenDistribution}
        style={styles.card}
        testID="race-pack"
      >
        {header}
        <View style={styles.thumbs}>
          {shown.map((item) => (
            <View key={item.productId} style={styles.thumbColumn}>
              <Thumb item={item} size={56} />
              <Text numberOfLines={1} size="xs" tone="secondary">
                {item.product ? FUEL_TYPE_LABELS[item.product.fuel_type] : copy.packUnknownProduct}
              </Text>
              <DataText weight="bold">×{item.quantity}</DataText>
            </View>
          ))}
          {items.length > shown.length ? (
            <View style={styles.thumbColumn}>
              <View style={styles.more}>
                <DataText tone="secondary" weight="bold">+{items.length - shown.length}</DataText>
              </View>
            </View>
          ) : null}
        </View>
        <View style={styles.footer}>
          <Text size="sm" weight="semibold">{actionLabel}</Text>
          <Ionicons color={colors.brand.forest} name="chevron-forward" size={18} />
        </View>
      </TopoCard>

      <DetailSheet
        footer={(
          <View style={styles.sheetFooter}>
            <ActionButton
              fullWidth
              onPress={() => {
                setListOpen(false);
                onOpenDistribution();
              }}
              testID="race-pack-edit"
              variant="outline"
            >
              {copy.packEditPlan}
            </ActionButton>
          </View>
        )}
        onClose={() => setListOpen(false)}
        subtitle={`${race.title} · ${readyLabel}`}
        testID="race-pack-sheet"
        title={copy.packTitle}
        visible={listOpen && hasPlanProducts}
      >
        {saveFailed ? (
          <Text accessibilityLiveRegion="polite" size="sm" style={styles.error} weight="semibold">{copy.packSaveFailed}</Text>
        ) : null}
        {items.map((item, index) => {
          const checked = checkedKeys.has(getRacePackCheckKey(item));
          const atStations = item.quantity - item.startQuantity;
          const places = [
            item.startQuantity > 0 ? copy.packAtStart.replace('{count}', String(item.startQuantity)) : null,
            atStations > 0 ? copy.packAtStations.replace('{count}', String(atStations)) : null,
          ].filter(Boolean).join(' · ');
          return (
            <Pressable
              key={item.productId}
              accessibilityLabel={`${nameOf(item)}, ${item.quantity}, ${places}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              onPress={() => void toggleItem(item)}
              style={[styles.row, index > 0 && styles.rowDivider]}
              testID={`race-pack-item-${item.productId}`}
            >
              <StampMark checked={checked} variationKey={item.productId} />
              <Thumb item={item} size={48} />
              <View style={styles.rowText}>
                <Text numberOfLines={2} size="sm" weight="semibold">{nameOf(item)}</Text>
                <Text size="xs" tone="secondary">{places}</Text>
              </View>
              <DataText size="xl" tone="brand" weight="bold">×{item.quantity}</DataText>
            </Pressable>
          );
        })}
      </DetailSheet>
    </>
  );
}

function Thumb({ item, size }: { item: RacePackItem; size: number }) {
  return (
    <View style={[styles.thumb, { width: size, height: size }]}>
      {item.product?.image_url ? (
        <Image source={{ uri: item.product.image_url }} style={{ width: size - 6, height: size - 6, resizeMode: 'contain' }} />
      ) : (
        <Ionicons color={colors.brand.forest} name="nutrition-outline" size={24} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14, marginBottom: 20 },
  header: { gap: 2 },
  titleRow: { alignItems: 'center', flexDirection: 'row', gap: spacing[2], justifyContent: 'space-between' },
  thumbs: { flexDirection: 'row', gap: 6 },
  thumbColumn: { alignItems: 'center', flex: 1, gap: spacing[1], maxWidth: 76 },
  thumb: {
    alignItems: 'center',
    backgroundColor: colors.surface.white,
    borderColor: colors.border.subtle,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  more: { height: 56, justifyContent: 'center' },
  footer: {
    alignItems: 'center',
    borderTopColor: colors.border.subtle,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 33,
    paddingTop: spacing[3],
  },
  link: { alignItems: 'center', flexDirection: 'row', gap: spacing[1] },
  sheetFooter: { flex: 1 },
  error: { color: colors.semantic.danger, marginBottom: spacing[2] },
  row: { alignItems: 'center', flexDirection: 'row', gap: spacing[3], minHeight: 48, paddingVertical: spacing[3] },
  rowDivider: { borderTopColor: colors.border.subtle, borderTopWidth: 1 },
  rowText: { flex: 1, gap: 2, minWidth: 0 },
});

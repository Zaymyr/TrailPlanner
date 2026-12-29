import Ionicons from '@expo/vector-icons/Ionicons';
import { CATALOG_RADII_KM, DEFAULT_CATALOG_RADIUS_KM, type CatalogRadiusKm } from '../../lib/catalogMapShared';
import { colors, radius, spacing } from '@pace-yourself/design-system';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { toCatalogPlace, type CatalogPlace } from '../../lib/catalogPlace';
import { searchTowns, TOWN_SEARCH_MIN_LENGTH, type TownSuggestion } from '../../lib/townSearch';
import type { MobileTranslations } from '../../locales/types';
import { ChoiceChip } from '../themed/ChoiceChip';
import { DetailSheet } from '../themed/DetailSheet';
import { Field } from '../themed/Field';
import { Text } from '../themed/Text';
import { TrailSignButton } from '../themed/TrailSignButton';

const SEARCH_DELAY_MS = 300;

type Town = Pick<TownSuggestion, 'label' | 'lat' | 'lng'>;
type Search = { status: 'idle' | 'loading' | 'done' | 'failed'; towns: TownSuggestion[] };
const IDLE: Search = { status: 'idle', towns: [] };

type Props = {
  visible: boolean;
  place: CatalogPlace | null;
  text: MobileTranslations['catalog']['explore'];
  onClose: () => void;
  /** `null` = races everywhere. */
  onApply: (place: CatalogPlace | null) => void;
};

/** « Où veux-tu courir ? »: a town, a radius, or everywhere. */
export function CatalogPlaceSheet({ visible, place, text, onClose, onApply }: Props) {
  const [query, setQuery] = useState('');
  const [town, setTown] = useState<Town | null>(null);
  const [radiusKm, setRadiusKm] = useState<CatalogRadiusKm>(DEFAULT_CATALOG_RADIUS_KM);
  const [search, setSearch] = useState<Search>(IDLE);

  // Reopening starts from the place in use, not from an abandoned search.
  useEffect(() => {
    if (!visible) return;
    setQuery(place?.label ?? '');
    setTown(place);
    setRadiusKm(place?.radiusKm ?? DEFAULT_CATALOG_RADIUS_KM);
    setSearch(IDLE);
  }, [place, visible]);

  useEffect(() => {
    if (!visible || town || query.trim().length < TOWN_SEARCH_MIN_LENGTH) {
      setSearch(IDLE);
      return undefined;
    }
    const controller = new AbortController();
    setSearch((current) => ({ status: 'loading', towns: current.towns }));
    const timer = setTimeout(() => {
      searchTowns(query, controller.signal)
        .then((towns) => {
          if (!controller.signal.aborted) setSearch({ status: 'done', towns });
        })
        .catch(() => {
          if (!controller.signal.aborted) setSearch({ status: 'failed', towns: [] });
        });
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, town, visible]);

  const selectTown = (next: TownSuggestion) => {
    setTown(next);
    setQuery(next.label);
    Keyboard.dismiss();
  };

  const draft = town ? toCatalogPlace({ ...town, radiusKm }) : null;
  const message = search.status === 'failed'
    ? text.placeSearchFailed
    : search.status === 'done' && search.towns.length === 0
      ? text.placeNoResult
      : null;

  return (
    <DetailSheet
      avoidKeyboard
      // No town yet: the field is the only next step, so no closed button is shown.
      footer={draft || place ? (
        <View style={styles.footer}>
          {draft ? (
            <TrailSignButton
              fullWidth
              label={text.placeApply}
              onPress={() => onApply(draft)}
              testID="catalog-place-apply"
              tilt={0}
              variant="solid"
              variationKey="catalog-place"
            />
          ) : null}
          {place ? (
            <Pressable accessibilityRole="button" onPress={() => onApply(null)} style={styles.everywhere} testID="catalog-place-everywhere">
              <Text tone="brand" weight="bold">{text.placeEverywhere}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : undefined}
      onClose={onClose}
      testID="catalog-place-sheet"
      title={text.placeTitle}
      visible={visible}
    >
      <View style={styles.body}>
        <Field
          accessibilityLabel={text.placeInput}
          autoCorrect={false}
          leading={<Ionicons color={colors.text.tertiary} name="search" size={18} />}
          maxLength={80}
          onChangeText={(value) => {
            setQuery(value);
            setTown(null);
          }}
          placeholder={text.placeInput}
          returnKeyType="search"
          testID="catalog-place-input"
          trailing={search.status === 'loading'
            ? <ActivityIndicator accessibilityLabel={text.placeSearching} color={colors.brand.forest} />
            : town ? <Ionicons color={colors.brand.forest} name="checkmark-circle" size={20} /> : null}
          value={query}
          variant="search"
        />

        {search.towns.length > 0 ? (
          <View style={styles.suggestions}>
            {search.towns.map((suggestion, index) => (
              <Pressable
                accessibilityLabel={[suggestion.label, suggestion.subtitle].filter(Boolean).join(', ')}
                accessibilityRole="button"
                key={`${suggestion.label}|${suggestion.lat},${suggestion.lng}`}
                onPress={() => selectTown(suggestion)}
                style={({ pressed }) => [styles.suggestion, index > 0 && styles.divider, pressed && styles.pressed]}
              >
                <Text numberOfLines={1} weight="bold">{suggestion.label}</Text>
                {suggestion.subtitle ? <Text numberOfLines={1} size="sm" tone="secondary">{suggestion.subtitle}</Text> : null}
              </Pressable>
            ))}
          </View>
        ) : null}
        {message ? <Text accessibilityLiveRegion="polite" size="sm" tone="secondary">{message}</Text> : null}

        <View style={styles.radiusBlock}>
          <Text weight="bold">{text.placeRadius}</Text>
          <View style={styles.radii}>
            {CATALOG_RADII_KM.map((value) => (
              <ChoiceChip
                key={value}
                label={`${value} km`}
                onPress={() => setRadiusKm(value)}
                selected={radiusKm === value}
                variant="pill"
              />
            ))}
          </View>
        </View>
        <Text size="xs" tone="tertiary">{text.placeCredit}</Text>
      </View>
    </DetailSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing[4] },
  suggestions: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border.subtle,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.white,
  },
  suggestion: { minHeight: 56, justifyContent: 'center', paddingHorizontal: spacing[4], paddingVertical: spacing[2] },
  divider: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  pressed: { backgroundColor: colors.brand.surface },
  radiusBlock: { gap: spacing[2] },
  radii: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  footer: { flex: 1, gap: spacing[1] },
  everywhere: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});

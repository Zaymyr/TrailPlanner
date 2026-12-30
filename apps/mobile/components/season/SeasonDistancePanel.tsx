import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, spacing } from '@pace-yourself/design-system';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatDistance, formatElevation } from '../../lib/displayFormat';
import { getSeasonFormatName, type SeasonFormat } from '../../lib/season';
import type { MobileTranslations } from '../../locales/types';
import { ActionButton } from '../themed/ActionButton';
import { Text } from '../themed/Text';

type Props = {
  eventName: string;
  formats: readonly SeasonFormat[];
  selectedRaceId: string | null;
  busy: boolean;
  locale: 'fr' | 'en';
  t: MobileTranslations;
  onChoose: (format: SeasonFormat) => void;
  onLater: () => void;
};

/** "Quelle distance ?": the heart is on the event, the time and the registration on one format. */
export function SeasonDistancePanel({ eventName, formats, selectedRaceId, busy, locale, t, onChoose, onLater }: Props) {
  return (
    <View style={styles.panel}>
      <View accessibilityRole="radiogroup" style={styles.list}>
        {formats.map((format) => {
          const selected = format.id === selectedRaceId;
          const distance = Number(format.distance_km) > 0 ? formatDistance(Number(format.distance_km), locale) : null;
          const climb = Number(format.elevation_gain_m) > 0 ? `${formatElevation(Number(format.elevation_gain_m), locale)} D+` : null;
          const name = getSeasonFormatName(format.name, eventName);
          const title = distance ?? name ?? format.name;
          const detail = [distance ? name : null, climb].filter(Boolean).join(' · ');
          return (
            <Pressable
              accessibilityLabel={[title, detail].filter(Boolean).join(', ')}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled: busy }}
              disabled={busy}
              key={format.id}
              onPress={() => onChoose(format)}
              style={({ pressed }) => [styles.option, selected && styles.selected, (pressed || busy) && styles.dimmed]}
              testID="season-distance-option"
            >
              <View style={styles.copy}>
                <Text weight="bold">{title}</Text>
                {detail ? <Text size="sm" tone="secondary">{detail}</Text> : null}
              </View>
              <Ionicons
                color={selected ? colors.brand.forest : colors.text.tertiary}
                name={selected ? 'checkmark-circle' : 'chevron-forward'}
                size={selected ? 22 : 18}
              />
            </Pressable>
          );
        })}
      </View>
      {selectedRaceId ? null : (
        <ActionButton disabled={busy} fullWidth onPress={onLater} testID="season-distance-later" variant="ghost">
          {t.season.distanceLater}
        </ActionButton>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing[3] },
  list: { gap: spacing[2] },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 56,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    borderWidth: 1,
    borderColor: colors.border.subtle,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.white,
  },
  selected: { borderColor: colors.brand.forest, backgroundColor: colors.brand.surface },
  dimmed: { opacity: 0.7 },
  copy: { flex: 1, minWidth: 0 },
});

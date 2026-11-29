import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, spacing } from '@pace-yourself/design-system';
import { Pressable, StyleSheet, View } from 'react-native';

import type { RecentRace } from '../../lib/recentRaces';
import { Heading } from '../themed/Heading';
import { Text } from '../themed/Text';
import { formatEventDate } from './plansHelpers';

type Props = {
  races: RecentRace[];
  locale: 'fr' | 'en';
  title: string;
  /** A tap opens the race's livret. */
  onOpenRace: (raceId: string) => void;
};

/** Races the runner opened lately on this device (guest or not); one tap reopens the livret. */
export function RecentRacesSection({ races, locale, title, onOpenRace }: Props) {
  if (races.length === 0) return null;

  return (
    <View style={styles.section} testID="recent-races-section">
      <Heading variant="h3">{title}</Heading>
      {races.map((race) => {
        const date = formatEventDate(race.raceDate ?? null, locale);
        return (
          <Pressable
            accessibilityLabel={date ? `${race.name}. ${date}` : race.name}
            accessibilityRole="button"
            key={race.raceId}
            onPress={() => onOpenRace(race.raceId)}
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          >
            <View style={styles.copy}>
              <Text weight="bold" size="base" numberOfLines={2}>{race.name}</Text>
              {date ? <Text tone="secondary" size="sm" numberOfLines={1}>{date}</Text> : null}
            </View>
            <Ionicons color={colors.brand.forest} name="chevron-forward" size={18} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing[2] },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.white,
  },
  cardPressed: { opacity: 0.82 },
  copy: { flex: 1, gap: 2 },
});

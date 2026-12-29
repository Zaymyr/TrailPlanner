import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, spacing } from '@pace-yourself/design-system';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useI18n } from '../../lib/i18n';
import { GoalFlag } from '../season/SeasonMarks';
import { ActionButton } from '../themed/ActionButton';
import { Heading } from '../themed/Heading';
import { IconAction } from '../themed/IconAction';
import { Text } from '../themed/Text';

type Props = {
  /** The runner already has a plan or a favorite: the season will not open empty. */
  hasRaces: boolean;
  onClose: () => void;
  onOpenSeason: () => void;
};

/** One-time presentation of « Ma saison » to a runner who knew « Mes courses ». */
export function SeasonAnnouncement({ hasRaces, onClose, onOpenSeason }: Props) {
  const { t } = useI18n();
  const copy = t.seasonAnnouncement;
  const points = [
    { icon: 'calendar-outline' as const, text: copy.pointTimeline },
    { icon: 'stopwatch-outline' as const, text: copy.pointTime },
    { icon: 'flag-outline' as const, text: copy.pointGoal },
  ];
  return (
    <Modal animationType="fade" onRequestClose={onClose} transparent visible>
      <SafeAreaView edges={['top', 'bottom']} style={styles.overlay}>
        <View accessibilityViewIsModal style={styles.sheet}>
          <View style={styles.close}>
            <IconAction accessibilityLabel={t.common.close} icon={<Ionicons color={colors.text.primary} name="close" size={20} />} onPress={onClose} />
          </View>
          <ScrollView bounces={false} contentContainerStyle={styles.content}>
            <View style={styles.flag}><GoalFlag /></View>
            <Text size="xs" tone="brand" weight="bold">{copy.badge}</Text>
            <Heading accessibilityRole="header" variant="h2">{copy.title}</Heading>
            <Text lineHeight="relaxed">{hasRaces ? copy.bodyWithRaces : copy.bodyEmpty}</Text>
            <View style={styles.points}>
              {points.map((point) => (
                <View key={point.icon} style={styles.point}>
                  <Ionicons color={colors.brand.forest} name={point.icon} size={20} />
                  <Text size="sm" style={styles.pointText}>{point.text}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
          <View style={styles.actions}>
            <ActionButton fullWidth onPress={() => { onClose(); onOpenSeason(); }} testID="season-announcement-open">
              {hasRaces ? copy.actionWithRaces : copy.actionEmpty}
            </ActionButton>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: spacing[4], backgroundColor: 'rgba(31,36,16,0.56)' },
  sheet: {
    maxHeight: '100%', maxWidth: 520, width: '100%', alignSelf: 'center', overflow: 'hidden',
    borderRadius: radius.xl, backgroundColor: colors.surface.cream,
  },
  close: { position: 'absolute', zIndex: 2, top: spacing[3], right: spacing[3] },
  content: { padding: spacing[5], paddingTop: spacing[6], gap: spacing[3] },
  flag: { marginBottom: spacing[1] },
  points: { gap: spacing[3], marginTop: spacing[1] },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3] },
  pointText: { flex: 1 },
  actions: { padding: spacing[5], paddingTop: spacing[2] },
});

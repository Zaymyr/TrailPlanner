import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../constants/colors';
import { ActionButton } from '../themed/ActionButton';
import { Text } from '../themed/Text';
import { TopoCard } from '../themed/TopoCard';
import { OnboardingShell } from './OnboardingIntroSteps';

type IoniconName = keyof typeof Ionicons.glyphMap;

/** Who the app is for this time: the runner (Livret coureur) or a supporter (Livret supporter). */
export type OnboardingAudience = 'runner' | 'supporter';

export type OnboardingRacebookIntroCopy = {
  audienceSubtitle: string;
  audienceTitle: string;
  discoverLater: string;
  runnerText: string;
  runnerTitle: string;
  supporterText: string;
  supporterTitle: string;
};

type OnboardingRacebookIntroProps = {
  busy: boolean;
  copy: OnboardingRacebookIntroCopy;
  /** Touching a role card goes straight to the matching guided catalog. */
  onChooseRace: (audience: OnboardingAudience) => void;
  onDiscoverLater: () => void;
};

/**
 * First-run welcome, one screen: the reader says whether they race or support
 * a runner, which opens the catalog in the matching guided mode (Livret coureur
 * or Livret supporter). The cards give touch feedback through `TopoCard`'s
 * interactive press state, a static scale with no animation, so reduced motion
 * needs no branch. Plan creation is offered later, from the RaceBook tour.
 */
export function OnboardingRacebookIntro({
  busy,
  copy,
  onChooseRace,
  onDiscoverLater,
}: OnboardingRacebookIntroProps) {
  const audienceChoices: { audience: OnboardingAudience; icon: IoniconName; text: string; title: string }[] = [
    { audience: 'runner', icon: 'walk', title: copy.runnerTitle, text: copy.runnerText },
    { audience: 'supporter', icon: 'people', title: copy.supporterTitle, text: copy.supporterText },
  ];

  return (
    <OnboardingShell showProgress={false}>
      <View>
        <Text accessibilityRole="header" style={styles.title}>{copy.audienceTitle}</Text>
        <Text style={styles.subtitle}>{copy.audienceSubtitle}</Text>
        <View style={styles.choiceList}>
          {audienceChoices.map((choice) => (
            <TopoCard
              key={choice.audience}
              accessibilityLabel={`${choice.title}. ${choice.text}`}
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              onPress={busy ? undefined : () => onChooseRace(choice.audience)}
              variant="interactive"
            >
              <View style={styles.choiceRow}>
                <View style={styles.choiceIcon}>
                  <Ionicons color={Colors.brandPrimary} name={choice.icon} size={26} />
                </View>
                <View style={styles.rowBody}>
                  <Text style={styles.choiceTitle}>{choice.title}</Text>
                  <Text style={styles.rowText}>{choice.text}</Text>
                </View>
                <Ionicons color={Colors.brandPrimary} name="chevron-forward" size={20} />
              </View>
            </TopoCard>
          ))}
        </View>
        <ActionButton isLoading={busy} onPress={onDiscoverLater} style={styles.softExit} variant="ghost">
          {copy.discoverLater}
        </ActionButton>
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '800', color: Colors.textPrimary, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 20 },
  choiceList: { gap: 14, marginBottom: 12 },
  choiceRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64 },
  choiceIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: Colors.brandSurface,
    borderWidth: 1,
    borderColor: Colors.brandBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '800', marginBottom: 2 },
  rowBody: { flex: 1, minWidth: 0 },
  rowText: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },
  softExit: { alignSelf: 'center', marginTop: 12 },
});

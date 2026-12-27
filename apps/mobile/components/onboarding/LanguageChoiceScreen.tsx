import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Colors } from '../../constants/colors';
import { translations } from '../../lib/i18n';
import { orderLanguageChoices } from '../../lib/languageChoice';
import { LOCALE_OPTIONS, type Locale } from '../../lib/localeRegistry';
import { Text } from '../themed/Text';
import { TopoCard } from '../themed/TopoCard';
import { OnboardingShell } from './OnboardingIntroSteps';

type LanguageChoiceScreenProps = {
  /** Touching a language saves it and moves on. */
  onSelect: (locale: Locale) => void;
  /** Phone language, listed first. */
  suggestedLocale: Locale;
};

/**
 * Very first screen of a first launch. Nothing says yet which language the reader
 * understands, so the question and each choice are written in their own language.
 */
export function LanguageChoiceScreen({ onSelect, suggestedLocale }: LanguageChoiceScreenProps) {
  const [suggested, ...others] = orderLanguageChoices(LOCALE_OPTIONS, suggestedLocale);

  return (
    <OnboardingShell showProgress={false}>
      <View testID="language-choice">
        <Text accessibilityRole="header" style={styles.title}>
          {translations[suggestedLocale].onboarding.languageTitle}
        </Text>
        <Text style={styles.subtitle}>
          {others.map((option) => translations[option.code].onboarding.languageTitle).join(' · ')}
        </Text>
        <View style={styles.choiceList}>
          {[suggested, ...others].map((option) => {
            const hint = translations[option.code].onboarding.languageHint;
            return (
              <TopoCard
                key={option.code}
                accessibilityLabel={`${option.label}. ${hint}`}
                accessibilityRole="button"
                onPress={() => onSelect(option.code)}
                testID={`language-choice-${option.code}`}
                variant="interactive"
              >
                <View style={styles.choiceRow}>
                  <View style={styles.choiceBadge}>
                    <Text style={styles.choiceBadgeText}>{option.shortLabel}</Text>
                  </View>
                  <View style={styles.choiceBody}>
                    <Text style={styles.choiceTitle}>{option.label}</Text>
                    <Text style={styles.choiceText}>{hint}</Text>
                  </View>
                  <Ionicons color={Colors.brandPrimary} name="chevron-forward" size={20} />
                </View>
              </TopoCard>
            );
          })}
        </View>
      </View>
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, fontWeight: '800', color: Colors.textPrimary, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 20 },
  choiceList: { gap: 14 },
  choiceRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64 },
  choiceBadge: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: Colors.brandSurface,
    borderWidth: 1,
    borderColor: Colors.brandBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceBadgeText: { color: Colors.brandPrimary, fontSize: 17, fontWeight: '800' },
  choiceBody: { flex: 1, minWidth: 0 },
  choiceTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '800', marginBottom: 2 },
  choiceText: { color: Colors.textSecondary, fontSize: 14, lineHeight: 20 },
});

import { memo } from 'react';
import { StyleSheet } from 'react-native';
import { Card } from '../themed/Card';
import { Text } from '../themed/Text';
import { TrailTabs } from '../themed/TrailTabs';
import { Colors } from '../../constants/colors';
import { LOCALE_OPTIONS, type Locale } from '../../lib/localeRegistry';

type ProfileLanguageSectionProps = {
  languageEnLabel: string;
  languageFrLabel: string;
  onSelectLocale: (locale: Locale) => void;
  selectedLocale: Locale;
  title: string;
};

function ProfileLanguageSectionComponent({
  languageEnLabel,
  languageFrLabel,
  onSelectLocale,
  selectedLocale,
  title,
}: ProfileLanguageSectionProps) {
  // The list comes from the language registry: a language added there appears
  // here under its own name until the dictionary provides a translated one.
  const translatedNames: Partial<Record<Locale, string>> = { fr: languageFrLabel, en: languageEnLabel };

  return (
    <Card style={styles.card} variationKey="profile-language">
      <Text style={styles.title}>{title}</Text>

      <TrailTabs<Locale>
        activeKey={selectedLocale}
        onChange={onSelectLocale}
        stretch
        tabs={LOCALE_OPTIONS.map((option) => ({
          key: option.code,
          label: `${option.shortLabel} ${translatedNames[option.code] ?? option.label}`,
        }))}
      />
    </Card>
  );
}

export const ProfileLanguageSection = memo(ProfileLanguageSectionComponent);

const styles = StyleSheet.create({
  card: {
    gap: 14,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
});

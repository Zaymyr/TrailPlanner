import { colors, spacing } from '@pace-yourself/design-system';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { parseLocalizedDecimal } from '../../lib/displayFormat';
import type { RecentRace } from '../../lib/recentRaces';
import type { SeasonStatus } from '../../lib/season';
import type { ManualSeasonRace } from '../../lib/seasonApi';
import type { MobileTranslations } from '../../locales/types';
import { DatePickerField } from '../inputs/DatePickerField';
import { RecentRacesSection } from '../plans/RecentRacesSection';
import { ActionButton } from '../themed/ActionButton';
import { Field } from '../themed/Field';
import { Text } from '../themed/Text';
import { TrailSignButton } from '../themed/TrailSignButton';
import { getStatusLabel } from './seasonCopy';
import { SegmentedChoice } from './SegmentedChoice';

/** Where a race comes from: the catalog first, the ones just opened, or the runner's own words. */
export function SeasonAddPanel({ recentRaces, locale, t, onBrowse, onOpenRace, onManual }: {
  recentRaces: RecentRace[];
  locale: 'fr' | 'en';
  t: MobileTranslations;
  onBrowse: () => void;
  onOpenRace: (raceId: string) => void;
  onManual: () => void;
}) {
  return (
    <View style={styles.panel}>
      <TrailSignButton fullWidth label={t.season.browseCatalog} onPress={onBrowse} testID="season-add-catalog" variant="solid" variationKey="season-add" />
      <RecentRacesSection locale={locale} onOpenRace={onOpenRace} races={recentRaces} title={t.plans.recentRacesTitle} />
      <ActionButton fullWidth onPress={onManual} testID="season-add-manual" variant="outline">{t.season.manualLink}</ActionButton>
    </View>
  );
}

function toIsoDay(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

/** Empty is allowed (the bib then has no time); a figure out of range is not. */
function readOptional(value: string, max: number): number | null | undefined {
  if (!value.trim()) return null;
  const parsed = parseLocalizedDecimal(value);
  return parsed !== null && parsed > 0 && parsed <= max ? parsed : undefined;
}

export function SeasonManualRacePanel({ busy, locale, t, onSubmit }: {
  busy: boolean;
  locale: 'fr' | 'en';
  t: MobileTranslations;
  onSubmit: (race: ManualSeasonRace) => void;
}) {
  const copy = t.season;
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState<Date | null>(null);
  const [distance, setDistance] = useState('');
  const [elevation, setElevation] = useState('');
  const [status, setStatus] = useState<SeasonStatus>('to_register');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!name.trim() || !location.trim() || !date) {
      setError(copy.manualMissing);
      return;
    }
    const distanceKm = readOptional(distance, 1000);
    const elevationGainM = readOptional(elevation, 100_000);
    if (distanceKm === undefined || elevationGainM === undefined) {
      setError(copy.manualInvalid);
      return;
    }
    setError(null);
    onSubmit({ name: name.trim(), location: location.trim(), date: toIsoDay(date), distanceKm, elevationGainM, status });
  };

  return (
    <View style={styles.panel}>
      <Field editable={!busy} label={copy.manualName} maxLength={200} onChangeText={setName} testID="season-manual-name" value={name} />
      <Field editable={!busy} label={copy.manualLocation} maxLength={200} onChangeText={setLocation} testID="season-manual-location" value={location} />
      <View style={styles.dateField}>
        <Text size="sm" weight="bold">{copy.manualDate}</Text>
        <DatePickerField
          accessibilityLabel={copy.manualDate}
          locale={locale}
          onChange={setDate}
          placeholder={copy.manualDatePlaceholder}
          unavailableMessage={t.common.datePickerUnavailable}
          value={date}
        />
      </View>
      <View style={styles.fields}>
        <Field containerStyle={styles.field} editable={!busy} keyboardType="decimal-pad" label={copy.distance} maxLength={6} onChangeText={setDistance} testID="season-manual-distance" unit="km" value={distance} />
        <Field containerStyle={styles.field} editable={!busy} keyboardType="number-pad" label={copy.elevation} maxLength={5} onChangeText={setElevation} testID="season-manual-elevation" unit="m" value={elevation} />
      </View>
      <SegmentedChoice
        accessibilityLabel={copy.registrationTitle}
        disabled={busy}
        onChange={setStatus}
        options={[
          { key: 'to_register', label: getStatusLabel('to_register', t) },
          { key: 'registered', label: getStatusLabel('registered', t) },
        ]}
        testID="season-manual-status"
        value={status}
      />
      {error ? <Text accessibilityLiveRegion="polite" size="sm" style={styles.error} weight="semibold">{error}</Text> : null}
      <TrailSignButton disabled={busy} fullWidth label={copy.manualSubmit} onPress={submit} testID="season-manual-submit" variant="solid" variationKey="season-manual" />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing[4] },
  fields: { flexDirection: 'row', gap: spacing[3] },
  field: { flex: 1 },
  dateField: { gap: 6 },
  error: { color: colors.semantic.danger },
});

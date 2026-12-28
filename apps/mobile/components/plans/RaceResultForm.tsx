import { colors, spacing } from '@pace-yourself/design-system';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatDuration } from '../../lib/planSummary';
import {
  closestStopChoice,
  computePlanTimes,
  parseFinishTime,
  STOP_CHOICES_MINUTES,
  type FinishTimeError,
  type RaceResult,
} from '../../lib/raceResult';
import type { RaceResultStatus } from '../../lib/raceResultShared';
import type { MobileTranslations } from '../../locales/types';
import { NUMERIC_KEYBOARD_ACCESSORY_ID } from '../inputs/NumericKeyboardAccessory';
import { Button } from '../themed/Button';
import { Card } from '../themed/Card';
import { ChoiceChip } from '../themed/ChoiceChip';
import { Field } from '../themed/Field';
import { Heading } from '../themed/Heading';
import { Text } from '../themed/Text';
import type { PlanRow } from './types';

type Props = {
  plan: PlanRow;
  raceName: string;
  initialResult: RaceResult | null;
  t: MobileTranslations;
  /** Set when a saved result is being corrected. */
  onCancel?: () => void;
  onSave: (answer: Omit<RaceResult, 'raceId'>) => Promise<void>;
};

export function RaceResultForm({ plan, raceName, initialResult, t, onCancel, onSave }: Props) {
  const copy = t.raceResult;
  const initialFinish = initialResult?.finishMinutes ?? null;
  const [hours, setHours] = useState(initialFinish == null ? '' : String(Math.floor(initialFinish / 60)));
  const [minutes, setMinutes] = useState(initialFinish == null ? '' : String(initialFinish % 60).padStart(2, '0'));
  const plannedStopChoice = useMemo(() => closestStopChoice(computePlanTimes(plan).stopMinutes), [plan]);
  const [stopMinutes, setStopMinutes] = useState(initialResult?.stopMinutes ?? plannedStopChoice);
  const [saving, setSaving] = useState<RaceResultStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const errorCopy: Record<FinishTimeError, string> = {
    missing: copy.errorMissing,
    invalid: copy.errorInvalid,
    stops: copy.errorStops,
    'too-fast': copy.errorTooFast,
  };

  const submit = async (answer: Omit<RaceResult, 'raceId'>) => {
    setSaving(answer.status);
    setError(null);
    try {
      await onSave(answer);
    } catch (caught) {
      console.warn('Unable to save the race result.', caught);
      setError(copy.saveFailed);
    } finally {
      setSaving(null);
    }
  };

  const submitTime = () => {
    const parsed = parseFinishTime(plan, { hours, minutes, stopMinutes });
    if ('error' in parsed) {
      setError(errorCopy[parsed.error]);
      return;
    }
    void submit({ status: 'finished', finishMinutes: parsed.finishMinutes, stopMinutes });
  };

  return (
    <Card surface="cream" style={styles.card} testID="race-result-form">
      <View style={styles.copy}>
        <Heading variant="h3">{copy.question.replace('{race}', raceName)}</Heading>
        <Text lineHeight="normal" size="sm" tone="secondary">{copy.questionHint}</Text>
      </View>
      <View style={styles.fields}>
        <Field
          containerStyle={styles.field}
          editable={!saving}
          inputAccessoryViewID={NUMERIC_KEYBOARD_ACCESSORY_ID}
          keyboardType="number-pad"
          label={copy.hours}
          maxLength={3}
          onChangeText={setHours}
          testID="race-result-hours"
          unit="h"
          value={hours}
        />
        <Field
          containerStyle={styles.field}
          editable={!saving}
          inputAccessoryViewID={NUMERIC_KEYBOARD_ACCESSORY_ID}
          keyboardType="number-pad"
          label={copy.minutes}
          maxLength={2}
          onChangeText={setMinutes}
          testID="race-result-minutes"
          unit="min"
          value={minutes}
        />
      </View>
      <View style={styles.stops}>
        <Text size="sm" weight="bold">{copy.stopsLabel}</Text>
        <View accessibilityRole="radiogroup" style={styles.chips}>
          {STOP_CHOICES_MINUTES.map((choice) => (
            <ChoiceChip
              accessibilityRole="radio"
              disabled={saving !== null}
              key={choice}
              label={choice === 0 ? copy.stopsNone : formatDuration(choice)}
              onPress={() => setStopMinutes(choice)}
              selected={stopMinutes === choice}
              variant="pill"
            />
          ))}
        </View>
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" size="sm" style={styles.error} testID="race-result-error" weight="semibold">
          {error}
        </Text>
      ) : null}
      <Button
        disabled={saving !== null}
        fullWidth
        isLoading={saving === 'finished'}
        onPress={submitTime}
        testID="race-result-submit"
      >
        {copy.submit}
      </Button>
      <View style={styles.exits}>
        <Button
          disabled={saving !== null}
          isLoading={saving === 'dnf'}
          onPress={() => void submit({ status: 'dnf', finishMinutes: null, stopMinutes: null })}
          size="sm"
          testID="race-result-dnf"
          variant="outline"
        >
          {copy.dnfAction}
        </Button>
        <Button
          disabled={saving !== null}
          isLoading={saving === 'dns'}
          onPress={() => void submit({ status: 'dns', finishMinutes: null, stopMinutes: null })}
          size="sm"
          testID="race-result-dns"
          variant="outline"
        >
          {copy.dnsAction}
        </Button>
        {onCancel ? (
          <Button disabled={saving !== null} onPress={onCancel} size="sm" variant="ghost">{t.common.cancel}</Button>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing[4] },
  copy: { gap: spacing[1] },
  fields: { flexDirection: 'row', gap: spacing[3] },
  field: { flex: 1 },
  stops: { gap: spacing[2] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  exits: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  error: { color: colors.semantic.danger },
});

import { colors, radius, spacing } from '@pace-yourself/design-system';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { formatDuration } from '../../lib/planSummary';
import {
  estimateSeasonMinutes,
  parseSeasonAnswer,
  type SeasonAnswerFields,
  type SeasonAnswerKind,
  type SeasonItem,
  type ParsedSeasonAnswer,
} from '../../lib/season';
import type { MobileTranslations } from '../../locales/types';
import { DataText } from '../themed/DataText';
import { Field } from '../themed/Field';
import { Text } from '../themed/Text';
import { TrailSignButton } from '../themed/TrailSignButton';
import { SegmentedChoice } from './SegmentedChoice';

/** One race more than this fits; beyond, the others are counted. */
const PREVIEW_COUNT = 4;

type Props = {
  /** Races whose time depends on the answer (no plan). */
  items: readonly SeasonItem[];
  initial: { flatPaceMinPerKm: number | null; utmbIndex: number | null; itraIndex: number | null };
  busy: boolean;
  t: MobileTranslations;
  onSave: (answer: ParsedSeasonAnswer) => void;
};

/** One answer among pace, rating and past race. The times move while typing; the last answer kept wins. */
export function SeasonEstimatePanel({ items, initial, busy, t, onSave }: Props) {
  const copy = t.season;
  const [kind, setKind] = useState<SeasonAnswerKind>('pace');
  const [fields, setFields] = useState<SeasonAnswerFields>(() => {
    const paceSeconds = initial.flatPaceMinPerKm ? Math.round(initial.flatPaceMinPerKm * 60) : null;
    return {
      paceMinutes: paceSeconds ? String(Math.floor(paceSeconds / 60)) : '',
      paceSeconds: paceSeconds ? String(paceSeconds % 60).padStart(2, '0') : '',
      ratingSource: initial.itraIndex && !initial.utmbIndex ? 'itra' : 'utmb',
      utmb: initial.utmbIndex ? String(initial.utmbIndex) : '',
      itra: initial.itraIndex ? String(initial.itraIndex) : '',
      distance: '',
      elevation: '',
      hours: '',
      minutes: '',
    };
  });
  const [showError, setShowError] = useState(false);
  const set = (key: keyof SeasonAnswerFields) => (value: string) => {
    setShowError(false);
    setFields((current) => ({ ...current, [key]: value }));
  };
  const previewed = items.length > PREVIEW_COUNT + 1 ? items.slice(0, PREVIEW_COUNT) : items;
  const answer = useMemo(() => parseSeasonAnswer(kind, fields), [kind, fields]);
  const error = { pace: copy.errorPace, rating: copy.errorRating, race: copy.errorRace }[kind];
  const ratingName = fields.ratingSource === 'utmb' ? 'UTMB' : 'ITRA';
  const fieldProps = { editable: !busy, keyboardType: 'number-pad' as const };

  return (
    <View style={styles.panel}>
      <SegmentedChoice
        accessibilityLabel={copy.estimate}
        disabled={busy}
        onChange={(value) => { setShowError(false); setKind(value); }}
        options={[
          { key: 'pace', label: copy.byPace },
          { key: 'rating', label: copy.byRating },
          { key: 'race', label: copy.byRace },
        ]}
        testID="season-answer"
        value={kind}
      />
      {kind === 'pace' ? (
        <View style={styles.group}>
          <Text>{copy.paceHint}</Text>
          <View style={styles.fields}>
            <Field {...fieldProps} containerStyle={styles.field} label={copy.paceMinutes} maxLength={2} onChangeText={set('paceMinutes')} testID="season-pace-minutes" value={fields.paceMinutes} />
            <Field {...fieldProps} containerStyle={styles.field} label={copy.paceSeconds} maxLength={2} onChangeText={set('paceSeconds')} testID="season-pace-seconds" value={fields.paceSeconds} />
          </View>
        </View>
      ) : null}
      {kind === 'rating' ? (
        <View style={styles.group}>
          <View style={styles.source}>
            <SegmentedChoice
              accessibilityLabel={copy.byRating}
              disabled={busy}
              onChange={(value) => set('ratingSource')(value)}
              options={[{ key: 'utmb', label: 'UTMB' }, { key: 'itra', label: 'ITRA' }]}
              testID="season-rating-source"
              value={fields.ratingSource}
            />
          </View>
          <Field
            {...fieldProps}
            helper={copy.ratingHelper.replace('{source}', ratingName)}
            label={copy.ratingLabel.replace('{source}', ratingName)}
            maxLength={4}
            onChangeText={set(fields.ratingSource)}
            testID="season-rating"
            value={fields[fields.ratingSource]}
          />
        </View>
      ) : null}
      {kind === 'race' ? (
        <View style={styles.group}>
          <Text>{copy.pastHint}</Text>
          <View style={styles.fields}>
            <Field {...fieldProps} containerStyle={styles.field} keyboardType="decimal-pad" label={copy.distance} maxLength={6} onChangeText={set('distance')} testID="season-past-distance" unit="km" value={fields.distance} />
            <Field {...fieldProps} containerStyle={styles.field} label={copy.elevation} maxLength={5} onChangeText={set('elevation')} testID="season-past-elevation" unit="m" value={fields.elevation} />
          </View>
          <View style={styles.fields}>
            <Field {...fieldProps} containerStyle={styles.field} label={copy.hours} maxLength={3} onChangeText={set('hours')} testID="season-past-hours" unit="h" value={fields.hours} />
            <Field {...fieldProps} containerStyle={styles.field} label={copy.minutes} maxLength={2} onChangeText={set('minutes')} testID="season-past-minutes" unit="min" value={fields.minutes} />
          </View>
        </View>
      ) : null}
      {showError && !answer ? (
        <Text accessibilityLiveRegion="polite" size="sm" style={styles.error} testID="season-estimate-error" weight="semibold">{error}</Text>
      ) : null}
      {items.length > 0 ? (
        <>
          <Text size="xs" tone="secondary">{copy.estimateNote}</Text>
          <View style={styles.preview}>
            {previewed.map((item, index) => {
              const minutes = answer ? estimateSeasonMinutes(item, answer.flatPaceMinPerKm) : null;
              return (
                <View accessible key={item.key} style={[styles.previewRow, index > 0 && styles.divider]}>
                  <Text numberOfLines={1} style={styles.previewName} weight="semibold">{item.title}</Text>
                  <DataText style={[styles.previewTime, !minutes && styles.previewMissing]} weight="bold">
                    {minutes ? formatDuration(minutes) : copy.timeUnknown}
                  </DataText>
                </View>
              );
            })}
          </View>
          {items.length > previewed.length ? (
            <Text size="xs" tone="secondary">{copy.estimateMore.replace('{count}', String(items.length - previewed.length))}</Text>
          ) : null}
        </>
      ) : null}
      <TrailSignButton
        disabled={busy}
        fullWidth
        label={copy.estimateSave}
        onPress={() => (answer ? onSave(answer) : setShowError(true))}
        testID="season-estimate-save"
        variant="solid"
        variationKey="season-estimate"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: spacing[4] },
  group: { gap: spacing[3] },
  fields: { flexDirection: 'row', gap: spacing[3] },
  field: { flex: 1 },
  source: { width: 180 },
  error: { color: colors.semantic.danger },
  preview: { paddingHorizontal: 14, borderRadius: radius.lg, backgroundColor: colors.surface.cream },
  previewRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[3], paddingVertical: 10 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  previewName: { flex: 1 },
  previewTime: { fontSize: 16, lineHeight: 20, color: colors.brand.forest },
  previewMissing: { color: colors.text.tertiary },
});

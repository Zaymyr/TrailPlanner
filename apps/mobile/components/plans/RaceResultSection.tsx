import { spacing } from '@pace-yourself/design-system';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useRaceResult } from '../../hooks/useRaceResult';
import { maybePromptForAppReview } from '../../lib/appReview';
import { formatDuration } from '../../lib/planSummary';
import { getRaceResultName, type RaceResult } from '../../lib/raceResult';
import type { MobileTranslations } from '../../locales/types';
import { Button } from '../themed/Button';
import { Card } from '../themed/Card';
import { Text } from '../themed/Text';
import { RaceResultForm } from './RaceResultForm';
import { RaceResultSheet } from './RaceResultSheet';
import type { PlanRow } from './types';

const REVIEW_DELAY_MS = 650;

type Props = {
  plans: PlanRow[];
  userId: string;
  locale: 'fr' | 'en';
  t: MobileTranslations;
  onPrepareRace: (raceId: string, flatPaceMinPerKm: number) => void;
  onBrowseRaces: () => void;
  onSaved: (result: RaceResult) => void;
  /** The result sheet can change the pace of the profile. */
  onClosed: () => void;
};

/**
 * After the race: "Tu as mis combien ?", then what the answer changes. One race at a time, the latest one,
 * at the top of "Mes courses" so it is found without any notification.
 */
export function RaceResultSection({ plans, userId, locale, t, onPrepareRace, onBrowseRaces, onSaved, onClosed }: Props) {
  const { current, save } = useRaceResult(plans, userId);
  const [editingRaceId, setEditingRaceId] = useState<string | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const reviewDueRef = useRef(false);
  if (!current) return null;

  const { plan, result } = current;
  const raceName = getRaceResultName(plan);

  if (!result || editingRaceId === plan.race_id) {
    return (
      <RaceResultForm
        initialResult={result}
        key={plan.id}
        onCancel={result ? () => setEditingRaceId(null) : undefined}
        onSave={async (answer) => {
          await save(plan, answer);
          if (plan.race_id) onSaved({ ...answer, raceId: plan.race_id });
          setEditingRaceId(null);
          reviewDueRef.current = answer.status === 'finished';
          if (answer.status !== 'dns') setSheetVisible(true);
        }}
        plan={plan}
        raceName={raceName}
        t={t}
      />
    );
  }

  return (
    <>
      <Card surface="cream" style={styles.card} testID="race-result-card">
        <View style={styles.copy}>
          <Text size="base" tone="brand" weight="bold">
            {result.finishMinutes == null
              ? t.raceResult.cardDnfTitle.replace('{race}', raceName)
              : t.raceResult.cardTitle
                .replace('{race}', raceName)
                .replace('{time}', formatDuration(result.finishMinutes))}
          </Text>
          <Text lineHeight="normal" size="sm" tone="secondary">{t.raceResult.cardBody}</Text>
        </View>
        <Button onPress={() => setSheetVisible(true)} size="sm" style={styles.action} variant="outline">
          {t.raceResult.cardCta}
        </Button>
      </Card>
      <RaceResultSheet
        locale={locale}
        onBrowseRaces={() => {
          setSheetVisible(false);
          onBrowseRaces();
        }}
        onClose={() => {
          setSheetVisible(false);
          onClosed();
          if (!reviewDueRef.current) return;
          reviewDueRef.current = false;
          // Once the result is read and its sheet is gone; the policy keeps its own limits.
          setTimeout(() => void maybePromptForAppReview({ hasFinishedRace: true }), REVIEW_DELAY_MS);
        }}
        onEdit={() => {
          setSheetVisible(false);
          setEditingRaceId(plan.race_id);
        }}
        onPrepareRace={(raceId, pace) => {
          setSheetVisible(false);
          onPrepareRace(raceId, pace);
        }}
        plan={plan}
        raceName={raceName}
        result={result}
        t={t}
        userId={userId}
        visible={sheetVisible}
      />
    </>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing[3] },
  copy: { gap: spacing[1] },
  action: { alignSelf: 'flex-start' },
});

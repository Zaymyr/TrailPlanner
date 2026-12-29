import { useEffect, useRef, useState } from 'react';

import { useRaceResult } from '../../hooks/useRaceResult';
import { maybePromptForAppReview } from '../../lib/appReview';
import { getRaceResultName, type RaceResult } from '../../lib/raceResult';
import type { MobileTranslations } from '../../locales/types';
import { RaceResultForm } from './RaceResultForm';
import { RaceResultSheet } from './RaceResultSheet';
import type { PlanRow } from './types';

const REVIEW_DELAY_MS = 650;

export type RaceResultView = { plan: PlanRow; result: RaceResult };

type Props = {
  plans: PlanRow[];
  userId: string;
  locale: 'fr' | 'en';
  t: MobileTranslations;
  /** Result to show, asked from its bib. A new object opens the sheet again. */
  opened: RaceResultView | null;
  /** The form is back at the top of the list. */
  onEdit: () => void;
  onPrepareRace: (raceId: string, flatPaceMinPerKm: number) => void;
  onBrowseRaces: () => void;
  onSaved: (result: RaceResult) => void;
  /** The result sheet can change the pace of the profile. */
  onClosed: () => void;
};

/**
 * After the race: "Tu as mis combien ?", asked for the latest one at the top of the season so it is found
 * without any notification, then what the answer changes. Later, the result opens from the bib of its race.
 */
export function RaceResultSection({
  plans, userId, locale, t, opened, onEdit, onPrepareRace, onBrowseRaces, onSaved, onClosed,
}: Props) {
  const { current, save } = useRaceResult(plans, userId);
  const [shown, setShown] = useState<RaceResultView | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [editing, setEditing] = useState<RaceResultView | null>(null);
  const reviewDueRef = useRef(false);
  useEffect(() => {
    if (!opened) return;
    setEditing(null);
    setShown(opened);
    setSheetVisible(true);
  }, [opened]);

  const asked = editing ?? (current && !current.result ? current : null);
  return (
    <>
      {asked ? (
        <RaceResultForm
          initialResult={asked.result}
          key={asked.plan.id}
          onCancel={asked.result ? () => setEditing(null) : undefined}
          onSave={async (answer) => {
            const { plan } = asked;
            await save(plan, answer);
            setEditing(null);
            if (!plan.race_id) return;
            const result = { ...answer, raceId: plan.race_id };
            onSaved(result);
            reviewDueRef.current = answer.status === 'finished';
            if (answer.status === 'dns') return;
            setShown({ plan, result });
            setSheetVisible(true);
          }}
          plan={asked.plan}
          raceName={getRaceResultName(asked.plan)}
          t={t}
        />
      ) : null}
      {shown ? (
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
            setEditing(shown);
            onEdit();
          }}
          onPrepareRace={(raceId, pace) => {
            setSheetVisible(false);
            onPrepareRace(raceId, pace);
          }}
          plan={shown.plan}
          raceName={getRaceResultName(shown.plan)}
          result={shown.result}
          t={t}
          userId={userId}
          visible={sheetVisible}
        />
      ) : null}
    </>
  );
}

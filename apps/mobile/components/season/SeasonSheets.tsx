import { colors, spacing } from '@pace-yourself/design-system';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { useSeason } from '../../hooks/useSeason';
import { usePlanProductMap } from '../../hooks/usePlanProductMap';
import type { DepartureCountdownCopy } from '../../lib/plansListPresentation';
import type { RecentRace } from '../../lib/recentRaces';
import type { SeasonAction, SeasonItem } from '../../lib/season';
import type { MobileTranslations } from '../../locales/types';
import type { RaceResultView } from '../plans/RaceResultSection';
import type { PlanRow } from '../plans/types';
import { ActionButton } from '../themed/ActionButton';
import { Button } from '../themed/Button';
import { DetailSheet } from '../themed/DetailSheet';
import { Field } from '../themed/Field';
import { Text } from '../themed/Text';
import { SeasonAddPanel, SeasonManualRacePanel } from './SeasonAddPanels';
import { SeasonDistancePanel } from './SeasonDistancePanel';
import { SeasonEstimatePanel } from './SeasonEstimatePanel';
import { SeasonRacePanel, type SeasonPlanHandlers } from './SeasonRacePanel';

/** What the one sheet of the season shows. iOS cannot stack two modals: a step replaces the previous one. */
export type SeasonSheetView =
  | { kind: 'race'; key: string; planId?: string }
  | { kind: 'distance'; key: string }
  | { kind: 'manage-plan'; key: string; planId: string }
  | { kind: 'estimate' }
  | { kind: 'add' }
  | { kind: 'manual' };

type Props = SeasonPlanHandlers & {
  view: SeasonSheetView | null;
  onChangeView: (view: SeasonSheetView | null) => void;
  season: ReturnType<typeof useSeason>;
  activePlanId: string | null;
  countdownCopy: DepartureCountdownCopy;
  readOnly: boolean;
  recentRaces: RecentRace[];
  locale: 'fr' | 'en';
  t: MobileTranslations;
  onBrowse: () => void;
  onOpenRacebook: (raceId: string) => void;
  onPrepare: (raceId: string) => void;
  onViewRace: (eventId: string) => void;
  onOpenResult: (view: RaceResultView) => void;
  onRenamePlan: (planId: string, name: string) => Promise<boolean>;
  onDeletePlan: (planId: string) => void;
};

const NO_PLANS: PlanRow[] = [];

function toNumber(value: number | string | null | undefined) {
  const parsed = value == null || value === '' ? Number.NaN : Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function SeasonSheets({
  view, onChangeView, season: controller, activePlanId, countdownCopy, readOnly, recentRaces, locale, t,
  onBrowse, onOpenRacebook, onPrepare, onViewRace, onOpenResult, onRenamePlan, onDeletePlan, ...planHandlers
}: Props) {
  const { season } = controller;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // The last view stays drawn while the sheet slides out.
  const [shown, setShown] = useState<SeasonSheetView | null>(view);
  if (view && view !== shown) setShown(view);
  useEffect(() => setFailed(false), [view]);

  const items = useMemo(
    () => [...season.upcoming, ...(season.lastPast ? [season.lastPast] : []), ...season.olderPast],
    [season],
  );
  const itemKey = shown && 'key' in shown ? shown.key : null;
  const found = itemKey ? items.find((candidate) => candidate.key === itemKey) ?? null : null;
  const [lastItem, setLastItem] = useState<SeasonItem | null>(null);
  if (found && found !== lastItem) setLastItem(found);
  const item = found ?? (lastItem?.key === itemKey ? lastItem : null);
  const plans = useMemo(() => (item ? [item.plan, ...item.otherPlans].filter((plan): plan is PlanRow => plan !== null) : NO_PLANS), [item]);
  const productMap = usePlanProductMap(plans);

  const close = () => {
    if (!busy) onChangeView(null);
  };
  /** Closes the sheet, then leaves the screen. */
  const leave = <T extends unknown[]>(action: (...args: T) => void) => (...args: T) => {
    onChangeView(null);
    action(...args);
  };
  const run = async (change: () => Promise<void>, next?: SeasonSheetView | null) => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await change();
      if (next !== undefined) onChangeView(next);
    } catch (error) {
      console.warn('Unable to update the season.', error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const estimated = season.upcoming.filter((candidate) => candidate.time.kind === 'estimate' || candidate.time.kind === 'missing-pace');
  const handleAction = (target: SeasonItem, action: Exclude<SeasonAction, null>) => {
    if (action === 'choose-distance') onChangeView({ kind: 'distance', key: target.key });
    else if (action === 'estimate') onChangeView({ kind: 'estimate' });
    else if (action === 'prepare' && target.raceId) leave(onPrepare)(target.raceId);
  };

  let title = '';
  let subtitle: string | null = null;
  let content = null;

  if (shown?.kind === 'race' && item) {
    const planId = shown.planId;
    title = item.title;
    subtitle = [
      item.date
        ? new Date(`${item.date.slice(0, 10)}T12:00:00`).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
          weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
        }).replace(/^./, (letter) => letter.toUpperCase())
        : t.season.undated,
      item.location,
    ].filter(Boolean).join(' · ');
    content = (
      <SeasonRacePanel
        activePlanId={activePlanId}
        busy={busy}
        countdownCopy={countdownCopy}
        item={item}
        locale={locale}
        onAction={handleAction}
        onChangeDistance={() => onChangeView({ kind: 'distance', key: item.key })}
        onChangeEstimate={() => onChangeView({ kind: 'estimate' })}
        onManagePlan={(id) => onChangeView({ kind: 'manage-plan', key: item.key, planId: id })}
        onOpenPlan={leave(planHandlers.onOpenPlan)}
        onOpenRacebook={leave(onOpenRacebook)}
        onOpenResult={() => {
          if (item.plan && item.result) leave(onOpenResult)({ plan: item.plan, result: item.result });
        }}
        onOpenRecap={leave(planHandlers.onOpenRecap)}
        onRemove={() => void run(() => controller.removeRace(item), null)}
        onSelectPlan={(id) => onChangeView({ kind: 'race', key: item.key, planId: id })}
        onSetStatus={(status) => void run(() => controller.setStatus(item, status))}
        onSharePlan={leave(planHandlers.onSharePlan)}
        onStartPlan={leave(planHandlers.onStartPlan)}
        onSetGoalLevel={(level) => void run(() => controller.setGoalLevel(item, level))}
        onViewRace={leave(onViewRace)}
        plan={plans.find((plan) => plan.id === planId) ?? item.plan ?? item.otherPlans[0] ?? null}
        productMap={productMap}
        readOnly={readOnly}
        t={t}
      />
    );
  } else if (shown?.kind === 'distance' && item) {
    title = t.season.distanceTitle;
    subtitle = item.title;
    content = (
      <>
        <SeasonDistancePanel
          busy={busy || readOnly}
          eventName={item.title}
          formats={item.formats}
          locale={locale}
          onChoose={(format) => void run(() => controller.chooseDistance(item, format), { kind: 'race', key: item.key })}
          onLater={close}
          selectedRaceId={item.raceId}
          t={t}
        />
        {!item.raceId && !readOnly ? (
          <ActionButton
            disabled={busy}
            fullWidth
            onPress={() => void run(() => controller.removeRace(item), null)}
            testID="season-distance-remove"
            variant="ghost"
          >
            {t.season.remove}
          </ActionButton>
        ) : null}
      </>
    );
  } else if (shown?.kind === 'manage-plan' && item) {
    const plan = plans.find((candidate) => candidate.id === shown.planId);
    title = t.plans.manageTitle;
    subtitle = item.title;
    content = plan ? (
      <ManagePlanPanel
        key={plan.id}
        name={plan.name}
        onDelete={leave(() => onDeletePlan(plan.id))}
        onRename={async (name) => {
          if (await onRenamePlan(plan.id, name)) onChangeView({ kind: 'race', key: item.key, planId: plan.id });
        }}
        t={t}
      />
    ) : null;
  } else if (shown?.kind === 'estimate') {
    title = t.season.estimate;
    subtitle = estimated.length === 0
      ? t.season.estimateSubtitleNone
      : estimated.length === 1
        ? t.season.estimateSubtitleOne
        : t.season.estimateSubtitleMany.replace('{count}', String(estimated.length));
    content = (
      <SeasonEstimatePanel
        busy={busy || readOnly}
        initial={{
          flatPaceMinPerKm: controller.flatPaceMinPerKm,
          utmbIndex: toNumber(controller.profile?.utmb_index),
          itraIndex: toNumber(controller.profile?.itra_index),
        }}
        items={estimated}
        onSave={({ source, ...answer }) => void run(() => controller.saveAnswer(answer, source), null)}
        t={t}
      />
    );
  } else if (shown?.kind === 'add') {
    title = t.season.addRace;
    content = (
      <SeasonAddPanel
        locale={locale}
        onBrowse={leave(onBrowse)}
        onManual={() => onChangeView({ kind: 'manual' })}
        onOpenRace={leave(onOpenRacebook)}
        recentRaces={recentRaces}
        t={t}
      />
    );
  } else if (shown?.kind === 'manual') {
    title = t.season.manualTitle;
    subtitle = t.season.manualSubtitle;
    content = (
      <SeasonManualRacePanel
        busy={busy || readOnly}
        locale={locale}
        onSubmit={(race) => void run(() => controller.addManualRace(race), null)}
        t={t}
      />
    );
  }

  return (
    <DetailSheet
      avoidKeyboard={shown?.kind === 'estimate' || shown?.kind === 'manual' || shown?.kind === 'manage-plan'}
      onClose={close}
      subtitle={subtitle}
      testID="season-sheet"
      title={title}
      visible={view !== null && content !== null}
    >
      {failed ? (
        <Text accessibilityLiveRegion="polite" size="sm" style={styles.error} testID="season-sheet-error" weight="semibold">
          {t.season.saveFailed}
        </Text>
      ) : null}
      {content}
    </DetailSheet>
  );
}

function ManagePlanPanel({ name, onRename, onDelete, t }: {
  name: string;
  onRename: (name: string) => Promise<void>;
  onDelete: () => void;
  t: MobileTranslations;
}) {
  const [value, setValue] = useState(name);
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (!value.trim() || saving) return;
    setSaving(true);
    await onRename(value.trim());
    setSaving(false);
  };
  return (
    <View style={styles.manage}>
      <Field
        autoCapitalize="sentences"
        editable={!saving}
        label={t.season.planName}
        maxLength={120}
        onChangeText={setValue}
        onSubmitEditing={() => void submit()}
        returnKeyType="done"
        testID="season-plan-name"
        value={value}
      />
      <Button disabled={!value.trim() || saving} fullWidth onPress={() => void submit()}>
        {saving ? t.common.saving : t.common.save}
      </Button>
      <ActionButton disabled={saving} fullWidth onPress={onDelete} testID="season-plan-delete" variant="destructive-outline">
        {t.common.delete}
      </ActionButton>
    </View>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.semantic.danger },
  manage: { gap: spacing[4] },
});

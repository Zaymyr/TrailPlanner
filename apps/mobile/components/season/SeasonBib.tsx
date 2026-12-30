import { colors, spacing } from '@pace-yourself/design-system';
import { Pressable, StyleSheet, View } from 'react-native';

import type { PlanPrimaryAction } from '../../lib/plansListPresentation';
import { resolveSeasonAction, type SeasonAction, type SeasonItem } from '../../lib/season';
import type { MobileTranslations } from '../../locales/types';
import { formatEventDate } from '../plans/plansHelpers';
import { ActionButton } from '../themed/ActionButton';
import { DataText } from '../themed/DataText';
import { Heading } from '../themed/Heading';
import { Text } from '../themed/Text';
import { TopoCard } from '../themed/TopoCard';
import { TrailSignButton } from '../themed/TrailSignButton';
import {
  describeSeasonItem,
  formatDaysUntil,
  formatSeasonFacts,
  formatSeasonTime,
  getStatusLabel,
  getTimeCaption,
} from './seasonCopy';
import { SEASON_BAND_WIDTH, SeasonTape, TimeStamp } from './SeasonMarks';

export type SeasonBibHandlers = {
  onOpen: (item: SeasonItem) => void;
  onAction: (item: SeasonItem, action: Exclude<SeasonAction, null>) => void;
  onOpenRacebook: (raceId: string) => void;
};

type BibProps = SeasonBibHandlers & {
  item: SeasonItem;
  locale: 'fr' | 'en';
  t: MobileTranslations;
};

export function getSeasonActionLabel(
  action: Exclude<SeasonAction, null>,
  t: MobileTranslations,
  planAction: PlanPrimaryAction = 'edit',
): string {
  if (action === 'plan') {
    if (planAction === 'start') return t.plans.startButton;
    return planAction === 'recap' ? t.planSummary.openRecap : t.plans.editButton;
  }
  return { 'choose-distance': t.season.chooseDistance, estimate: t.season.estimate, prepare: t.season.prepare }[action];
}

/** One race of the season: name, time, distance and climb. The rest is in the opened bib. */
export function SeasonBib({ item, locale, t, onOpen, onAction }: BibProps) {
  const action = resolveSeasonAction(item);
  // The question takes the place of the missing time.
  const question = action === 'choose-distance' || action === 'estimate' ? action : null;
  const time = formatSeasonTime(item);
  const facts = formatSeasonFacts(item, locale);

  return (
    <TopoCard contours={false} padded={false}>
      <Pressable
        accessibilityActions={question
          ? [{ name: 'activate' }, { name: 'answer', label: getSeasonActionLabel(question, t) }]
          : undefined}
        accessibilityLabel={describeSeasonItem(item, locale, t)}
        accessibilityRole="button"
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'answer' && question) onAction(item, question);
          else onOpen(item);
        }}
        onPress={() => onOpen(item)}
        style={({ pressed }) => [styles.small, item.status ? styles.smallBesideBand : null, pressed && styles.pressed]}
        testID="season-bib"
      >
        <Text numberOfLines={2} size="base" weight="bold">{item.title}</Text>
        <View style={styles.line}>
          {time ? <DataText style={styles.smallTime} weight="bold">{time}</DataText> : null}
          {question ? (
            <Pressable hitSlop={12} onPress={() => onAction(item, question)} testID={`season-bib-${question}`}>
              <Text size="sm" tone="brand" weight="bold">{getSeasonActionLabel(question, t)}</Text>
            </Pressable>
          ) : null}
          {facts ? <Text size="sm" tone="secondary">{facts}</Text> : null}
        </View>
      </Pressable>
      {item.status ? <SeasonTape label={getStatusLabel(item.status, t)} status={item.status} /> : null}
    </TopoCard>
  );
}

/** The race coming next: the time in large, then what to do now. */
export function NextRaceBib({
  item, locale, t, planAction, onOpen, onAction, onOpenRacebook,
}: BibProps & { planAction: PlanPrimaryAction }) {
  const action = resolveSeasonAction(item);
  const time = formatSeasonTime(item);
  const facts = formatSeasonFacts(item, locale);
  const showsTime = item.time.kind !== 'missing-distance' && item.time.kind !== 'unknown';
  const racebookRaceId = item.hasRacebook ? item.raceId : null;

  return (
    <TopoCard contours={false} padded={false} style={[styles.next, item.status ? styles.nextBesideBand : null]}>
      <Pressable
        accessibilityLabel={`${formatDaysUntil(item.date, t)}, ${describeSeasonItem(item, locale, t)}`}
        accessibilityRole="button"
        onPress={() => onOpen(item)}
        style={({ pressed }) => [styles.nextContent, pressed && styles.pressed]}
        testID="season-next-bib"
      >
        <View style={styles.nextCopy}>
          <Text size="sm" tone="brand" weight="bold">{formatDaysUntil(item.date, t)}</Text>
          <Heading numberOfLines={3} style={styles.nextTitle} variant="h2">{item.title}</Heading>
          {facts ? <Text size="sm" tone="secondary">{facts}</Text> : null}
        </View>
        {showsTime ? (
          <View>
            <DataText maxFontSizeMultiplier={1.3} style={[styles.nextTime, !time && styles.nextTimeMissing]} weight="bold">
              {time ?? t.season.timeUnknown}
            </DataText>
            <Text size="xs" tone="secondary">{getTimeCaption(item, t)}</Text>
          </View>
        ) : null}
      </Pressable>
      <SeasonActions
        action={action}
        item={item}
        onAction={onAction}
        onOpenRacebook={racebookRaceId ? () => onOpenRacebook(racebookRaceId) : undefined}
        planAction={planAction}
        t={t}
      />
      {item.status ? <SeasonTape label={getStatusLabel(item.status, t)} status={item.status} /> : null}
    </TopoCard>
  );
}

/** The livret first when the race has one, then the next step; a single sign when there is only one. */
export function SeasonActions({ item, action, planAction, t, onAction, onOpenRacebook }: {
  item: SeasonItem;
  action: SeasonAction;
  planAction: PlanPrimaryAction;
  t: MobileTranslations;
  onAction: SeasonBibHandlers['onAction'];
  onOpenRacebook?: () => void;
}) {
  if (!action && !onOpenRacebook) return null;
  const label = action ? getSeasonActionLabel(action, t, planAction) : null;

  if (!onOpenRacebook || !action || !label) {
    return (
      <TrailSignButton
        accessibilityLabel={`${label ?? t.catalog.racebookCta} — ${item.title}`}
        fullWidth
        label={label ?? t.catalog.racebookCta}
        onPress={action ? () => onAction(item, action) : onOpenRacebook}
        testID={`season-action-${action ?? 'racebook'}`}
        variant="solid"
        variationKey={`${item.key}|action`}
      />
    );
  }
  // Before a plan, the next step leads and the livret stays one tap away.
  if (action !== 'plan') {
    return (
      <View style={styles.stackedActions}>
        <TrailSignButton
          accessibilityLabel={`${label} — ${item.title}`}
          fullWidth
          label={label}
          onPress={() => onAction(item, action)}
          testID={`season-action-${action}`}
          variant="solid"
          variationKey={`${item.key}|action`}
        />
        <ActionButton
          accessibilityLabel={`${t.catalog.racebookCta} — ${item.title}`}
          fullWidth
          onPress={onOpenRacebook}
          testID="season-action-racebook"
          variant="outline"
        >
          {t.catalog.racebookCta}
        </ActionButton>
      </View>
    );
  }
  return (
    <View style={styles.actions}>
      <TrailSignButton
        accessibilityLabel={`${t.catalog.racebookCta} — ${item.title}`}
        label={t.catalog.racebookCta}
        onPress={onOpenRacebook}
        style={styles.racebook}
        testID="season-action-racebook"
        variant="solid"
        variationKey={`${item.key}|racebook`}
      />
      <ActionButton
        accessibilityLabel={`${label} — ${item.title}`}
        onPress={() => onAction(item, action)}
        style={styles.secondary}
        testID={`season-action-${action}`}
        variant="outline"
      >
        {label}
      </ActionButton>
    </View>
  );
}

/** A race already run: its real time stamped, once the runner has given it. */
export function PastRaceBib({ item, locale, t, onOpen, showDate = false }: Pick<BibProps, 'item' | 'locale' | 't' | 'onOpen'> & {
  /** Off the trail, the bib carries its own date. */
  showDate?: boolean;
}) {
  const time = formatSeasonTime(item);
  const facts = item.result?.status === 'dnf' ? t.season.dnf : formatSeasonFacts(item, locale);
  return (
    <TopoCard contours={false} padded={false}>
      <Pressable
        accessibilityLabel={describeSeasonItem(item, locale, t)}
        accessibilityRole="button"
        onPress={() => onOpen(item)}
        style={({ pressed }) => [styles.past, pressed && styles.pressed]}
        testID="season-past-bib"
      >
        <View style={styles.pastCopy}>
          <Text numberOfLines={2} weight="bold">{item.title}</Text>
          {showDate && item.date ? <Text size="xs" tone="secondary">{formatEventDate(item.date, locale)}</Text> : null}
          {facts ? <Text size="xs" tone="secondary">{facts}</Text> : null}
        </View>
        {time ? <TimeStamp>{time}</TimeStamp> : null}
      </Pressable>
    </TopoCard>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  small: { gap: 5, minHeight: 44, paddingHorizontal: 14, paddingVertical: 13 },
  smallBesideBand: { paddingRight: 14 + SEASON_BAND_WIDTH },
  nextBesideBand: { paddingRight: 10 + SEASON_BAND_WIDTH },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 12, rowGap: 4 },
  smallTime: { fontSize: 18, lineHeight: 22, color: colors.brand.forest },
  next: { gap: spacing[3], paddingBottom: spacing[4], paddingHorizontal: 10, paddingTop: 14 },
  nextContent: { gap: spacing[3], paddingHorizontal: 6 },
  nextCopy: { gap: 3 },
  nextTitle: { fontSize: 20, lineHeight: 25 },
  nextTime: { fontSize: 34, lineHeight: 40, color: colors.brand.forest },
  nextTimeMissing: { color: colors.text.tertiary },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] },
  stackedActions: { gap: spacing[2] },
  racebook: { flexShrink: 0 },
  secondary: { flexGrow: 1, flexBasis: 88, minWidth: 88, paddingHorizontal: 6 },
  past: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  pastCopy: { flex: 1, minWidth: 0 },
});

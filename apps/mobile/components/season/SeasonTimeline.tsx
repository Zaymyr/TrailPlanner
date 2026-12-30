import { colors, radius, spacing } from '@pace-yourself/design-system';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { parseCatalogDate } from '../../lib/catalogVisibility';
import { resolvePlanPrimaryAction } from '../../lib/plansListPresentation';
import type { Season, SeasonItem } from '../../lib/season';
import type { MobileTranslations } from '../../locales/types';
import { DataText } from '../themed/DataText';
import { Text } from '../themed/Text';
import { TrailRail } from '../themed/TrailRail';
import { StampMark } from '../themed/trail/StampMark';
import { NextRaceBib, PastRaceBib, SeasonBib, type SeasonBibHandlers } from './SeasonBib';
import { GoalFlag } from './SeasonMarks';

type Props = SeasonBibHandlers & {
  season: Season;
  activePlanId: string | null;
  locale: 'fr' | 'en';
  t: MobileTranslations;
  onAddRace: () => void;
};

/** The season as one dated trail: the last race run, today, then every race to come, soonest first. */
export function SeasonTimeline({ season, activePlanId, locale, t, onAddRace, ...handlers }: Props) {
  const [next, ...later] = season.upcoming;
  const nowMs = Date.now();
  const currentYear = new Date(nowMs).getFullYear();
  const yearOf = (item: SeasonItem) => (item.date ? parseCatalogDate(item.date)?.getFullYear() ?? null : null);
  // The year is written once, where it changes.
  const showsYear = (item: SeasonItem, previous: SeasonItem | undefined) => {
    const year = yearOf(item);
    return year !== null && year !== (previous ? yearOf(previous) : currentYear);
  };

  return (
    <View testID="season-timeline">
      <TrailRail style={styles.rail} />
      <View style={styles.rows}>
        {season.lastPast ? (
          <TrailRow item={season.lastPast} locale={locale} marker="done" showYear={showsYear(season.lastPast, undefined)} t={t}>
            <PastRaceBib item={season.lastPast} locale={locale} onOpen={handlers.onOpen} t={t} />
          </TrailRow>
        ) : null}
        <View accessible style={styles.today}>
          <View style={styles.todayMarker}><View style={styles.todayDot} /></View>
          <Text size="sm" style={styles.todayLabel} weight="bold">{t.season.today}</Text>
          <View style={styles.todayLine} />
        </View>
        {next ? (
          <TrailRow item={next} locale={locale} marker={GOAL_MARKER[next.goalLevel]} showYear={showsYear(next, undefined)} t={t}>
            <NextRaceBib
              item={next}
              locale={locale}
              planAction={next.plan ? resolvePlanPrimaryAction(next.plan, nowMs, activePlanId) : 'edit'}
              t={t}
              {...handlers}
            />
          </TrailRow>
        ) : (
          <View style={styles.emptyRow}>
            <Pressable
              accessibilityRole="button"
              onPress={onAddRace}
              style={({ pressed }) => [styles.empty, pressed && styles.pressed]}
              testID="season-next-empty"
            >
              <Text style={styles.centered} tone="brand" weight="bold">{t.season.nextRace}</Text>
              <Text size="sm" style={styles.centered} tone="secondary">{t.season.nextRaceBody}</Text>
            </Pressable>
          </View>
        )}
        {later.map((item, index) => (
          <TrailRow
            item={item}
            key={item.key}
            locale={locale}
            marker={GOAL_MARKER[item.goalLevel]}
            showYear={showsYear(item, index === 0 ? next : later[index - 1])}
            t={t}
          >
            <SeasonBib item={item} locale={locale} t={t} {...handlers} />
          </TrailRow>
        ))}
      </View>
    </View>
  );
}

const GOAL_MARKER = { main: 'goal', secondary: 'secondary', training: 'dot' } as const;

function TrailRow({ item, marker, locale, t, showYear, children }: {
  item: SeasonItem;
  marker: 'dot' | 'goal' | 'secondary' | 'done';
  locale: 'fr' | 'en';
  t: MobileTranslations;
  showYear: boolean;
  children: ReactNode;
}) {
  const date = item.date ? parseCatalogDate(item.date) : null;
  return (
    <View style={styles.row}>
      {/* The bib already speaks the full date. */}
      <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.date}>
        {date ? (
          <>
            <DataText maxFontSizeMultiplier={1.1} style={styles.day} weight="bold">{String(date.getDate())}</DataText>
            <Text maxFontSizeMultiplier={1.1} numberOfLines={1} size="xs" tone="secondary">
              {date.toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', { month: 'short' })}
            </Text>
            {showYear ? (
              <Text maxFontSizeMultiplier={1.1} size="xs" tone="secondary" weight="bold">{String(date.getFullYear())}</Text>
            ) : null}
          </>
        ) : (
          <Text maxFontSizeMultiplier={1} size="xs" style={styles.undated} tone="secondary">{t.season.undated}</Text>
        )}
      </View>
      <View style={styles.marker}>
        {marker === 'done' ? <StampMark checked variationKey={item.key} /> : null}
        {marker === 'dot' ? <View style={styles.dot} /> : null}
        {marker === 'goal' ? <View style={styles.flag}><GoalFlag /></View> : null}
        {marker === 'secondary' ? <View style={styles.smallFlag}><GoalFlag secondary /></View> : null}
      </View>
      <View style={styles.bib}>{children}</View>
    </View>
  );
}

const DATE_WIDTH = 36;
const MARKER_WIDTH = 36;

const styles = StyleSheet.create({
  rail: { position: 'absolute', top: 0, bottom: 0, left: DATE_WIDTH + MARKER_WIDTH / 2 - 1 },
  rows: { gap: spacing[3] },
  row: { flexDirection: 'row', alignItems: 'center' },
  date: { width: DATE_WIDTH, alignItems: 'flex-end' },
  day: { fontSize: 18, lineHeight: 21, color: colors.text.primary },
  undated: { textAlign: 'right' },
  marker: { width: MARKER_WIDTH, alignItems: 'center' },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: colors.surface.sand,
    backgroundColor: colors.brand.forest,
  },
  flag: { paddingVertical: 3, backgroundColor: colors.surface.sand },
  smallFlag: { paddingVertical: 3, backgroundColor: colors.surface.sand },
  bib: { flex: 1, minWidth: 0 },
  today: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], marginLeft: DATE_WIDTH },
  todayMarker: { width: MARKER_WIDTH, alignItems: 'center' },
  todayDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.surface.sand,
    backgroundColor: colors.accent.amber,
  },
  todayLabel: { color: colors.trail.amberInk },
  todayLine: { flex: 1, height: 1.5, backgroundColor: colors.accent.amber },
  emptyRow: { marginLeft: DATE_WIDTH + MARKER_WIDTH },
  empty: {
    alignItems: 'center',
    gap: 2,
    padding: spacing[5],
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border.strong,
    borderRadius: radius.xl,
  },
  pressed: { opacity: 0.8 },
  centered: { textAlign: 'center' },
});

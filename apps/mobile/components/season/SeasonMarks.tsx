import { colors, radius } from '@pace-yourself/design-system';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import type { SeasonStatus } from '../../lib/season';
import { DataText } from '../themed/DataText';
import { Text } from '../themed/Text';

const TAPE: Record<SeasonStatus, { background: string; ink: string }> = {
  registered: { background: colors.brand.forest, ink: colors.text.inverse },
  to_register: { background: colors.trail.tapeBannerBorder, ink: colors.text.primary },
  // Grey: planned, nothing done yet. Never red, which read as a problem.
  interested: { background: colors.border.strong, ink: colors.text.primary },
};

export const SEASON_BAND_WIDTH = 24;

/** Coloured edge down the right side of a bib: the registration status. The bib speaks it. */
export function SeasonTape({ status, label }: { status: SeasonStatus; label: string }) {
  const tone = TAPE[status];
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.band, { backgroundColor: tone.background }]}
    >
      {/* Wider than the band, then turned: the label reads from top to bottom. */}
      <View style={styles.bandTurn}>
        <Text maxFontSizeMultiplier={1} numberOfLines={1} style={[styles.bandLabel, { color: tone.ink }]} weight="bold">
          {label}
        </Text>
      </View>
    </View>
  );
}

/** Flag planted on the trail at the date of a goal: full for the main one, small and hollow for a secondary one. */
export function GoalFlag({ secondary = false }: { secondary?: boolean }) {
  if (secondary) {
    return (
      <Svg height={22} width={18}>
        <Rect fill={colors.trail.signPost} height={21} rx={1} width={2} x={1} y={1} />
        <Path d="M3.5 2.5 L15 6.5 L3.5 10.5 Z" fill={colors.surface.sand} stroke={colors.accent.amber} strokeLinejoin="round" strokeWidth={1.5} />
      </Svg>
    );
  }
  return (
    <Svg height={30} width={24}>
      <Rect fill={colors.trail.signPost} height={29} rx={1} width={2.5} x={1} y={1} />
      <Path d="M4 2 L22 8 L4 14 Z" fill={colors.accent.amber} />
    </Svg>
  );
}

/** Real time stamped on the bib of a race already run. */
export function TimeStamp({ children }: { children: string }) {
  return (
    <View style={styles.stamp}>
      <DataText maxFontSizeMultiplier={1.2} style={styles.stampTime} weight="bold">{children}</DataText>
    </View>
  );
}

const styles = StyleSheet.create({
  band: {
    position: 'absolute',
    top: -1,
    right: -1,
    bottom: -1,
    width: SEASON_BAND_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderTopRightRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  bandTurn: {
    width: 160,
    height: SEASON_BAND_WIDTH,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '90deg' }],
  },
  bandLabel: { fontSize: 11, lineHeight: 14, letterSpacing: 0.4, textTransform: 'uppercase' },
  stamp: {
    borderWidth: 2,
    borderColor: colors.brand.forest,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 2,
    transform: [{ rotate: '-4deg' }],
  },
  stampTime: { fontSize: 16, lineHeight: 20, color: colors.brand.forest },
});

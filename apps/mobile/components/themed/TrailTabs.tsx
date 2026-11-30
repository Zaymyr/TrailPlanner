import { colors, mobileComponents, spacing } from '@pace-yourself/design-system';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { Text } from './Text';
import { capLeanForWidth, createTrailRandom } from '../../lib/trailSignature';
import { SignPlate } from './TrailSignButton';
import { useTrailSeed } from './TrailSeedProvider';

export type TrailTab<T extends string> = {
  key: T;
  label: string;
  accessibilityLabel?: string;
  /** Small trailing adornment such as an unread dot. */
  trailing?: ReactNode;
  testID?: string;
};

type Props<T extends string> = {
  tabs: TrailTab<T>[];
  activeKey: T;
  onChange: (key: T) => void;
  /** Lets the row scroll horizontally when labels overflow. */
  scrollable?: boolean;
  /**
   * Tabs share the full width in equal parts. With `scrollable`, each tab is
   * at least 1/n of the visible width and the row scrolls only when a label
   * does not fit its share.
   */
  stretch?: boolean;
  style?: StyleProp<ViewStyle>;
};

type Leg = { x: number; width: number; height: number };

const { minHeight, trackHeight, paddingHorizontal } = mobileComponents.trailTabs;
const { dash, gap } = mobileComponents.timeline;
const PLANK_INSET = 3;
/** Inactive labels keep the same horizontal room as a plank would leave. */
const LABEL_SIDE_ROOM = 6;
const PLANK_DEPTH = mobileComponents.trailSign.depth;
/** Room kept beside the active tab when it is scrolled into view. */
const SCROLL_MARGIN = 16;

/**
 * In-page tabs drawn as a trail: labels sit along a dotted path. Only the
 * active tab is a raised, painted plank (the `solid` trail sign wood: grain,
 * knot, routed groove, bevel, thickness, cast shadow; straight unless
 * `trailVariation.tabPlank` gives it a lean) with a bold light label.
 * Inactive tabs are plain semibold secondary text with the same 44-point
 * target (no bare-wood plank: navigation stays quiet). Selection is carried by
 * label weight and the painted plank together, never by color alone. Centered
 * by default; `stretch` fills the width. With `scrollable`, the active tab is
 * scrolled fully into view when it changes or is first laid out.
 */
export function TrailTabs<T extends string>({
  tabs,
  activeKey,
  onChange,
  scrollable = false,
  stretch = false,
  style,
}: Props<T>) {
  const trailSeed = useTrailSeed();
  const [legs, setLegs] = useState<Partial<Record<T, Leg>>>({});
  const [rowWidth, setRowWidth] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const scrollXRef = useRef(0);
  const hasScrolledRef = useRef(false);
  const activeLeg = legs[activeKey];

  // Keep the active plank fully visible (e.g. a pre-selected race far right).
  useEffect(() => {
    if (!scrollable || !activeLeg || viewportWidth <= 0 || rowWidth <= viewportWidth) return;
    const left = scrollXRef.current;
    const right = left + viewportWidth;
    let target: number | null = null;
    if (activeLeg.x < left + SCROLL_MARGIN) target = activeLeg.x - SCROLL_MARGIN;
    else if (activeLeg.x + activeLeg.width > right - SCROLL_MARGIN) target = activeLeg.x + activeLeg.width + SCROLL_MARGIN - viewportWidth;
    // The first placement (initial selection) jumps; later changes animate.
    const animated = hasScrolledRef.current;
    hasScrolledRef.current = true;
    if (target === null) return;
    const next = Math.max(0, Math.min(rowWidth - viewportWidth, target));
    scrollRef.current?.scrollTo({ x: next, animated });
    scrollXRef.current = next;
  }, [activeKey, activeLeg, rowWidth, scrollable, viewportWidth]);
  // Scrollable stretch: equal shares of the visible width, growing if needed.
  const minTabWidth = stretch && scrollable && viewportWidth > 0 ? Math.floor(viewportWidth / Math.max(1, tabs.length)) : 0;
  const handleTabLayout = (key: T) => (event: LayoutChangeEvent) => {
    const { x, width, height } = event.nativeEvent.layout;
    setLegs((current) => {
      const previous = current[key];
      if (previous && previous.x === x && previous.width === width && previous.height === height) return current;
      return { ...current, [key]: { x, width, height } };
    });
  };

  const row = (
    <View
      accessibilityRole="tablist"
      onLayout={(event) => setRowWidth(Math.round(event.nativeEvent.layout.width))}
      style={[styles.row, stretch ? styles.rowStretch : styles.rowCentered]}
    >
      {rowWidth > 0 ? (
        <Svg accessible={false} height={trackHeight} style={styles.track} width={rowWidth}>
          <Line
            stroke={colors.border.strong}
            strokeDasharray={[dash, gap]}
            strokeLinecap="round"
            strokeWidth={2}
            x1={1}
            x2={rowWidth - 1}
            y1={trackHeight / 2}
            y2={trackHeight / 2}
          />
        </Svg>
      ) : null}
      {tabs.map((tab) => {
        const active = tab.key === activeKey;
        const leg = legs[tab.key];
        return (
          <Pressable
            accessibilityLabel={tab.accessibilityLabel ?? tab.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            key={tab.key}
            onLayout={handleTabLayout(tab.key)}
            onPress={() => onChange(tab.key)}
            style={({ pressed }) => [
              styles.tab,
              stretch && (scrollable ? { flexGrow: 1, minWidth: minTabWidth } : styles.tabStretch),
              // Token lean (0 since the 2026-11-30 "calmer chrome": functional
              // controls stand straight), capped by the plank width.
              active && { transform: [{ rotate: `${capLeanForWidth(createTrailRandom(trailSeed.seed, `tab|${tab.label}`, trailSeed.amount).lean('tilt', mobileComponents.trailVariation.tabPlank.tilt), leg?.width ?? 0)}deg` }] },
              pressed && styles.pressed,
            ]}
            testID={tab.testID}
          >
            {/* Only the active tab gets a plank; inactive tabs are plain text. */}
            {leg && active ? (
              <SignPlate
                height={Math.max(0, leg.height - PLANK_INSET * 2 - PLANK_DEPTH)}
                raised
                shape="plank"
                style={styles.plank}
                variant="solid"
                variationKey={`tab|${tab.key}|on`}
                width={Math.max(0, leg.width - PLANK_INSET * 2)}
              />
            ) : null}
            <Text
              numberOfLines={1}
              size="sm"
              weight={active ? 'bold' : 'semibold'}
              style={[styles.label, { color: active ? colors.text.inverse : colors.text.secondary }]}
            >
              {tab.label}
            </Text>
            {tab.trailing}
          </Pressable>
        );
      })}
    </View>
  );

  if (!scrollable) return <View style={style}>{row}</View>;

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      horizontal
      onLayout={(event) => {
        const next = Math.round(event.nativeEvent.layout.width);
        setViewportWidth((current) => (current === next ? current : next));
      }}
      onScroll={(event) => {
        scrollXRef.current = event.nativeEvent.contentOffset.x;
      }}
      ref={scrollRef}
      scrollEventThrottle={32}
      showsHorizontalScrollIndicator={false}
      style={style}
    >
      {row}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: { flexGrow: 1 },
  row: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingBottom: trackHeight,
  },
  rowCentered: { justifyContent: 'center' },
  rowStretch: { justifyContent: 'space-between' },
  track: { position: 'absolute', left: 0, bottom: 0 },
  tab: {
    minHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[1.5],
    // Keeps at least 10 points between the label and the plank edge (same
    // width active or not, so selecting a tab never moves the others).
    paddingHorizontal: Math.max(paddingHorizontal, LABEL_SIDE_ROOM + 10),
  },
  tabStretch: { flex: 1 },
  plank: { top: PLANK_INSET, left: PLANK_INSET },
  // Keeps the label centered on the plank face, above its thickness.
  label: { marginBottom: PLANK_DEPTH },
  pressed: { opacity: 0.7 },
});

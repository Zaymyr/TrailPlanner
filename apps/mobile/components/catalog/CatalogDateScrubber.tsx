import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Colors } from '../../constants/colors';
import { useReduceMotion } from '../../hooks/useReduceMotion';
import {
  buildMonthTicks,
  clampFraction,
  contentYAtFraction,
  formatScrubberDay,
  formatScrubberMonth,
  getScrubberDate,
  type ScrubberGeometry,
  type ScrubberLayout,
} from '../../lib/catalogDateScrubber';
import { selectionHaptic } from '../../lib/haptics';
import { DataText } from '../themed/DataText';
import { Text } from '../themed/Text';

const HANDLE_HEIGHT = 64;
const HANDLE_WIDTH = 56;
const TICK_HEIGHT = 22;
const TICK_MIN_GAP = 26;
const IDLE_HIDE_MS = 1500;
const FADE_MS = 160;

type Props = {
  layout: ScrubberLayout;
  /** `trackTop` and `trackBottom` bound the handle's centre line. */
  geometry: ScrubberGeometry;
  locale: 'fr' | 'en';
  scrollY: Animated.Value;
  undatedLabel: string;
  onScrollTo: (offset: number) => void;
  onScrubEnd: (from: Date | null, to: Date | null) => void;
};

/**
 * Google Photos style date lift on the left edge of the Courses list: it shows
 * while the list moves, names the month in view, and drags to any date. It covers
 * the decorative image rail, never the heart on the right. Touch only: screen
 * readers keep the month headings and the date filter.
 */
export function CatalogDateScrubber({ layout, geometry, locale, scrollY, undatedLabel, onScrollTo, onScrubEnd }: Props) {
  const reduceMotion = useReduceMotion();
  const [visible, setVisible] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [date, setDate] = useState<Date | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const fractionValue = useRef(new Animated.Value(0)).current;
  const fractionRef = useRef(0);
  const draggingRef = useRef(false);
  const dateRef = useRef<Date | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const frameRef = useRef<number | null>(null);
  const travel = Math.max(1, geometry.trackBottom - geometry.trackTop);

  const scheduleHide = useCallback(() => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setVisible(false), IDLE_HIDE_MS);
  }, []);

  /** Moves the handle and refreshes the date; true when the month changed. */
  const moveTo = useCallback((fraction: number) => {
    fractionRef.current = fraction;
    fractionValue.setValue(fraction);
    const next = getScrubberDate(layout, contentYAtFraction(fraction, geometry));
    const previous = dateRef.current;
    if (next?.getTime() === previous?.getTime()) return false;
    dateRef.current = next;
    setDate(next);
    return next?.getMonth() !== previous?.getMonth() || next?.getFullYear() !== previous?.getFullYear();
  }, [fractionValue, geometry, layout]);

  useEffect(() => {
    const listenerId = scrollY.addListener(({ value }) => {
      // The finger leads while dragging; pull-to-refresh is not browsing.
      if (draggingRef.current || value <= 0) return;
      moveTo(clampFraction(value / geometry.maxOffset));
      setVisible(true);
      scheduleHide();
    });
    return () => scrollY.removeListener(listenerId);
  }, [geometry.maxOffset, moveTo, scheduleHide, scrollY]);

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: reduceMotion ? 0 : FADE_MS,
      useNativeDriver: true,
    }).start();
  }, [opacity, reduceMotion, visible]);

  useEffect(() => () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
  }, []);

  // The responder is created once: a list refresh during a drag must not drop the gesture.
  const latest = useRef({ geometry, moveTo, onScrollTo, onScrubEnd, scheduleHide, travel });
  useEffect(() => {
    latest.current = { geometry, moveTo, onScrollTo, onScrubEnd, scheduleHide, travel };
  });

  const responder = useMemo(() => {
    let startFraction = 0;
    let startDate: Date | null = null;
    let moved = false;

    const scrollToHandle = () => {
      frameRef.current = null;
      latest.current.onScrollTo(fractionRef.current * latest.current.geometry.maxOffset);
    };
    const finish = () => {
      draggingRef.current = false;
      setDragging(false);
      latest.current.scheduleHide();
      if (moved) latest.current.onScrubEnd(startDate, dateRef.current);
    };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        startFraction = fractionRef.current;
        startDate = dateRef.current;
        moved = false;
        draggingRef.current = true;
        setDragging(true);
        // Also stops a list that is still gliding.
        scrollToHandle();
      },
      onPanResponderMove: (_event, gesture) => {
        if (gesture.dy !== 0) moved = true;
        const monthChanged = latest.current.moveTo(clampFraction(startFraction + gesture.dy / latest.current.travel));
        if (monthChanged) void selectionHaptic();
        if (frameRef.current === null) frameRef.current = requestAnimationFrame(scrollToHandle);
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    });
  }, []);

  const ticks = useMemo(
    () => (dragging ? buildMonthTicks(layout, geometry, TICK_MIN_GAP) : []),
    [dragging, geometry, layout],
  );
  const handleMonth = date ? formatScrubberMonth(date, locale) : null;

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents={visible ? 'box-none' : 'none'}
      style={[StyleSheet.absoluteFill, { opacity }]}
      testID="catalog-date-scrubber"
    >
      {ticks.map((tick) => {
        const label = formatScrubberMonth(tick.date, locale);
        return (
          <View
            key={tick.key}
            pointerEvents="none"
            style={[styles.tick, { top: geometry.trackTop + tick.fraction * travel - TICK_HEIGHT / 2 }]}
          >
            <DataText maxFontSizeMultiplier={1.1} style={styles.tickLabel}>
              {tick.date.getMonth() === 0 ? `${label.month} ${label.year}` : label.month}
            </DataText>
          </View>
        );
      })}
      <Animated.View
        pointerEvents="box-none"
        style={[
          styles.handleRow,
          {
            top: geometry.trackTop - HANDLE_HEIGHT / 2,
            transform: [{
              translateY: fractionValue.interpolate({ inputRange: [0, 1], outputRange: [0, travel] }),
            }],
          },
        ]}
      >
        <View
          {...responder.panHandlers}
          hitSlop={{ right: 8, top: 8, bottom: 8 }}
          style={[styles.handle, dragging && styles.handleActive]}
          testID="catalog-date-scrubber-handle"
        >
          <Ionicons color={Colors.textOnBrand} name="chevron-up" size={12} />
          <DataText maxFontSizeMultiplier={1.1} numberOfLines={1} style={styles.handleMonth} weight="bold">
            {handleMonth?.month ?? '–'}
          </DataText>
          {handleMonth ? (
            <DataText maxFontSizeMultiplier={1.1} numberOfLines={1} style={styles.handleYear}>{handleMonth.year}</DataText>
          ) : null}
          <Ionicons color={Colors.textOnBrand} name="chevron-down" size={12} />
        </View>
        {dragging ? (
          <View pointerEvents="none" style={styles.bubble}>
            <Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={styles.bubbleLabel}>
              {date ? formatScrubberDay(date, locale) : undatedLabel}
            </Text>
          </View>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  handleRow: {
    position: 'absolute',
    left: 0,
    height: HANDLE_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    // Clears the finger, which hides everything right next to the handle.
    gap: 28,
  },
  handle: {
    width: HANDLE_WIDTH,
    height: HANDLE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
    backgroundColor: Colors.brandPrimary,
    shadowColor: '#1A1A1A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  handleActive: {
    backgroundColor: Colors._darkSurface,
  },
  handleMonth: {
    color: Colors.textOnBrand,
    fontSize: 13,
    lineHeight: 16,
  },
  handleYear: {
    color: Colors.textOnBrand,
    fontSize: 11,
    lineHeight: 14,
  },
  bubble: {
    borderRadius: 14,
    backgroundColor: Colors._darkSurface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    shadowColor: '#1A1A1A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 6,
  },
  bubbleLabel: {
    color: Colors.textOnBrand,
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 22,
  },
  tick: {
    position: 'absolute',
    left: 6,
    height: TICK_HEIGHT,
    justifyContent: 'center',
    borderRadius: TICK_HEIGHT / 2,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.surface,
    paddingHorizontal: 8,
  },
  tickLabel: {
    color: Colors.textSecondary,
    fontSize: 11,
    lineHeight: 14,
  },
});

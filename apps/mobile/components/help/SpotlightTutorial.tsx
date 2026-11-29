import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  BackHandler,
  Easing,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
  type LayoutRectangle,
  type NativeMethods,
  type ViewStyle
} from 'react-native';
import { ActionButton } from '../themed/ActionButton';
import { Text } from '../themed/Text';
import Svg, { Defs, Mask, Rect } from 'react-native-svg';
import { Colors } from '../../constants/colors';
import { buildSpotlightHoleGeometry, shouldAnimateSpotlightHole } from '../../lib/spotlightHole';
import { SpotlightRect, TutorialStep, type SpotlightPlacement } from '../../lib/helpTutorial';

export type TutorialMeasurableTarget = {
  measureLayout: (
    relativeToNativeComponentRef: number | NativeMethods,
    onSuccess: (x: number, y: number, width: number, height: number) => void,
    onFail?: () => void,
  ) => void;
  measureInWindow: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
} | null;

type SpotlightTutorialProps<TTargetKey extends string = string> = {
  activeStepIndex: number;
  closeLabel: string;
  /**
   * When false, touching the dimmed backdrop does nothing instead of closing
   * the tutorial (guided onboarding tours that must not end by accident).
   */
  dismissOnBackdropPress?: boolean;
  doneLabel: string;
  loadingLabel: string;
  nextLabel: string;
  onClose: () => void;
  onNext: () => void;
  onPrevious: () => void;
  previousLabel: string;
  steps: TutorialStep<TTargetKey>[];
  targetRect: SpotlightRect | null;
  visible: boolean;
  viewportHeight: number;
  viewportWidth: number;
};

type TutorialTargetProps<TTargetKey extends string = string> = {
  children: React.ReactNode;
  onMeasure: (targetKey: TTargetKey, layout: LayoutRectangle) => void;
  onRegisterRef?: (targetKey: TTargetKey, ref: TutorialMeasurableTarget) => void;
  style?: StyleProp<ViewStyle>;
  targetKey: TTargetKey;
};

const CARD_WIDTH = 320;
const CARD_GAP = 16;
const CARD_SIDE_MARGIN = 16;
const DEFAULT_HIGHLIGHT_PADDING = 10;
const DEFAULT_HIGHLIGHT_RADIUS = 18;
const CARD_MAX_HEIGHT = 320;
const CARD_MIN_VISIBLE_HEIGHT = 168;
const MIN_BOTTOM_SPACE = 220;
const SCRIM_COLOR = 'rgba(15, 23, 42, 0.58)';
const MASK_ID = 'tutorialSpotlightMask';
const HOLE_MOVE_MS = 220;

// The hole geometry is animated with the built-in Animated API (SVG props, so no native driver).
// Do not use react-native-reanimated here: Metro cannot resolve its semver 7 dependency.
const AnimatedRect = Animated.createAnimatedComponent(Rect);

export function TutorialTarget<TTargetKey extends string>({
  children,
  onMeasure,
  onRegisterRef,
  style,
  targetKey,
}: TutorialTargetProps<TTargetKey>) {
  const targetRef = useRef<View>(null);

  useEffect(() => {
    onRegisterRef?.(targetKey, targetRef.current);
  }, [onRegisterRef, targetKey]);

  const handleLayout = (event: LayoutChangeEvent) => {
    onMeasure(targetKey, event.nativeEvent.layout);
    onRegisterRef?.(targetKey, targetRef.current);
  };

  return (
    <View ref={targetRef} collapsable={false} onLayout={handleLayout} style={style}>
      {children}
    </View>
  );
}

export function SpotlightTutorial<TTargetKey extends string = string>({
  activeStepIndex,
  closeLabel,
  dismissOnBackdropPress = true,
  doneLabel,
  loadingLabel,
  nextLabel,
  onClose,
  onNext,
  onPrevious,
  previousLabel,
  steps,
  targetRect,
  visible,
  viewportHeight,
  viewportWidth,
}: SpotlightTutorialProps<TTargetKey>) {
  const step = steps[activeStepIndex] ?? null;
  const isLastStep = activeStepIndex >= steps.length - 1;
  const hasPrevious = activeStepIndex > 0;
  const centered = step?.centered === true;

  useEffect(() => {
    if (!visible) return undefined;

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });

    return () => subscription.remove();
  }, [onClose, visible]);

  const highlightPadding = step?.highlightPadding ?? DEFAULT_HIGHLIGHT_PADDING;
  const highlightRadiusValue = step?.highlightRadius ?? DEFAULT_HIGHLIGHT_RADIUS;

  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  const holeX = useRef(new Animated.Value(0)).current;
  const holeY = useRef(new Animated.Value(0)).current;
  const holeWidth = useRef(new Animated.Value(0)).current;
  const holeHeight = useRef(new Animated.Value(0)).current;
  const holeRadius = useRef(new Animated.Value(DEFAULT_HIGHLIGHT_RADIUS)).current;
  const holePlacedRef = useRef(false);

  // Screen readers hear each step as soon as it is shown.
  const announcement = visible && step ? `${step.title}. ${step.body}` : null;
  useEffect(() => {
    if (announcement) AccessibilityInfo.announceForAccessibility(announcement);
  }, [activeStepIndex, announcement]);

  const highlightRect = useMemo(() => {
    if (centered || !targetRect || viewportWidth <= 0 || viewportHeight <= 0) {
      return null;
    }

    return {
      x: Math.max(8, targetRect.x - highlightPadding),
      y: Math.max(8, targetRect.y - highlightPadding),
      width: Math.min(targetRect.width + highlightPadding * 2, viewportWidth - 16),
      height: targetRect.height + highlightPadding * 2,
    };
  }, [centered, highlightPadding, targetRect, viewportHeight, viewportWidth]);

  // Reduced motion, or the first placement: the hole goes straight to its target.
  useEffect(() => {
    if (!visible || !highlightRect) {
      holePlacedRef.current = false;
      return undefined;
    }
    const target = buildSpotlightHoleGeometry(highlightRect, highlightRadiusValue);
    const values: [Animated.Value, number][] = [
      [holeX, target.x],
      [holeY, target.y],
      [holeWidth, target.width],
      [holeHeight, target.height],
      [holeRadius, target.radius],
    ];
    const animate = shouldAnimateSpotlightHole({ alreadyPlaced: holePlacedRef.current, reduceMotion });
    holePlacedRef.current = true;
    if (!animate) {
      values.forEach(([value, toValue]) => value.setValue(toValue));
      return undefined;
    }
    const animation = Animated.parallel(
      values.map(([value, toValue]) =>
        Animated.timing(value, {
          toValue,
          duration: HOLE_MOVE_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ),
    );
    animation.start();
    return () => animation.stop();
  }, [highlightRadiusValue, highlightRect, holeHeight, holeRadius, holeWidth, holeX, holeY, reduceMotion, visible]);

  const cardStyle = useMemo<StyleProp<ViewStyle>>(() => {
    if (!step) {
      return [styles.card];
    }

    if (!highlightRect) {
      const width = Math.min(CARD_WIDTH, viewportWidth - CARD_SIDE_MARGIN * 2);
      const maxHeight = Math.min(CARD_MAX_HEIGHT, viewportHeight - CARD_SIDE_MARGIN * 2);
      const estimatedCardHeight = Math.min(maxHeight, 260);
      const top = Math.max(
        CARD_SIDE_MARGIN,
        Math.round((viewportHeight - estimatedCardHeight) / 2),
      );

      return [
        styles.card,
        {
          left: Math.max(CARD_SIDE_MARGIN, Math.round((viewportWidth - width) / 2)),
          maxHeight,
          top,
          width,
        },
      ];
    }

    const width = Math.min(CARD_WIDTH, viewportWidth - CARD_SIDE_MARGIN * 2);
    const maxCardHeight = Math.min(CARD_MAX_HEIGHT, viewportHeight - CARD_SIDE_MARGIN * 2);
    const targetCenter = highlightRect.x + highlightRect.width / 2;
    const left = Math.min(
      Math.max(CARD_SIDE_MARGIN, targetCenter - width / 2),
      Math.max(CARD_SIDE_MARGIN, viewportWidth - width - CARD_SIDE_MARGIN),
    );

    const topSpace = Math.max(0, highlightRect.y - CARD_GAP - CARD_SIDE_MARGIN);
    const bottomSpace = Math.max(
      0,
      viewportHeight - (highlightRect.y + highlightRect.height) - CARD_GAP - CARD_SIDE_MARGIN,
    );
    const maxAvailableSpace = Math.max(topSpace, bottomSpace);
    if (maxAvailableSpace < 140) {
      const estimatedCardHeight = Math.min(maxCardHeight, 260);
      const fallbackTop = Math.max(
        CARD_SIDE_MARGIN,
        Math.round((viewportHeight - estimatedCardHeight) / 2),
      );

      return [
        styles.card,
        {
          maxHeight: maxCardHeight,
          left: Math.max(CARD_SIDE_MARGIN, Math.round((viewportWidth - width) / 2)),
          top: fallbackTop,
          width,
        },
      ];
    }

    const requestedPlacement = step.placement ?? 'auto';
    let placement = resolvePlacement(requestedPlacement, topSpace, bottomSpace);

    const preferredSpace = placement === 'top' ? topSpace : bottomSpace;
    const alternateSpace = placement === 'top' ? bottomSpace : topSpace;
    if (preferredSpace < CARD_MIN_VISIBLE_HEIGHT && alternateSpace > preferredSpace) {
      placement = placement === 'top' ? 'bottom' : 'top';
    }

    const availableHeight = placement === 'top' ? topSpace : bottomSpace;
    const maxHeight = Math.min(maxCardHeight, availableHeight);
    const top =
      placement === 'top'
        ? Math.max(CARD_SIDE_MARGIN, highlightRect.y - CARD_GAP - maxHeight)
        : Math.min(
            highlightRect.y + highlightRect.height + CARD_GAP,
            Math.max(CARD_SIDE_MARGIN, viewportHeight - maxHeight - CARD_SIDE_MARGIN),
          );

    return [
      styles.card,
      { left, maxHeight, top, width },
    ];
  }, [highlightRect, step, viewportHeight, viewportWidth]);

  if (!visible || !step || viewportWidth <= 0 || viewportHeight <= 0) {
    return null;
  }

  return (
    <View pointerEvents="box-none" style={styles.overlay}>
      <Svg height={viewportHeight} pointerEvents="none" style={styles.svgOverlay} width={viewportWidth}>
        <Defs>
          <Mask id={MASK_ID}>
            <Rect fill="#ffffff" height={viewportHeight} width={viewportWidth} x={0} y={0} />
            {highlightRect ? (
              <AnimatedRect
                height={holeHeight}
                rx={holeRadius}
                ry={holeRadius}
                width={holeWidth}
                x={holeX}
                y={holeY}
                fill="#000000"
              />
            ) : null}
          </Mask>
        </Defs>

        <Rect
          fill={SCRIM_COLOR}
          height={viewportHeight}
          mask={`url(#${MASK_ID})`}
          width={viewportWidth}
          x={0}
          y={0}
        />

        {highlightRect ? (
          <>
            <AnimatedRect
              height={holeHeight}
                rx={holeRadius}
                ry={holeRadius}
                width={holeWidth}
                x={holeX}
                y={holeY}
              fill="transparent"
              stroke="rgba(255,255,255,0.92)"
              strokeWidth={2}
            />
            <AnimatedRect
              height={holeHeight}
                rx={holeRadius}
                ry={holeRadius}
                width={holeWidth}
                x={holeX}
                y={holeY}
              fill="transparent"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth={12}
            />
          </>
        ) : null}
      </Svg>

      <Pressable
        accessible={false}
        importantForAccessibility="no"
        onPress={dismissOnBackdropPress ? onClose : undefined}
        style={styles.dismissLayer}
      />

      <View accessibilityViewIsModal style={cardStyle}>
        <View style={styles.cardHeader}>
          <Text style={styles.progressText}>
            {activeStepIndex + 1} / {steps.length}
          </Text>
          <TouchableOpacity
            accessibilityLabel={closeLabel}
            accessibilityRole="button"
            hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
            onPress={onClose}
            style={styles.closeButton}
          >
            <Text style={styles.closeButtonText}>{closeLabel}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          bounces={false}
          contentContainerStyle={styles.cardContent}
          showsVerticalScrollIndicator={false}
          style={styles.cardScroll}
        >
          <Text accessibilityRole="header" style={styles.title}>{step.title}</Text>
          <Text style={styles.body}>{step.body}</Text>

          {!highlightRect && !centered ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={Colors.brandPrimary} />
              <Text style={styles.loadingText}>{loadingLabel}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.actionsRow}>
          {/* No closed-trail "Précédent" on the first step: the slot stays empty. */}
          {hasPrevious ? (
            <ActionButton arrowDirection="back" onPress={onPrevious} size="sm" style={styles.actionButton} variant="ghost">
              {previousLabel}
            </ActionButton>
          ) : (
            <View style={styles.actionButton} />
          )}

          <ActionButton onPress={onNext} size="sm" style={styles.actionButton}>
            {isLastStep ? doneLabel : nextLabel}
          </ActionButton>
        </View>
      </View>
    </View>
  );
}

function resolvePlacement(
  placement: SpotlightPlacement,
  topSpace: number,
  bottomSpace: number,
): Exclude<SpotlightPlacement, 'auto'> {
  if (placement === 'top' || placement === 'bottom') {
    return placement;
  }

  if (bottomSpace >= MIN_BOTTOM_SPACE || bottomSpace >= topSpace) {
    return 'bottom';
  }

  return 'top';
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 50,
    // Android draws elevated siblings (e.g. a shadowed header) above higher
    // zIndex views without elevation: keep the scrim on top of them.
    elevation: 24,
  },
  svgOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  dismissLayer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  card: {
    position: 'absolute',
    backgroundColor: Colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 18,
    paddingVertical: 18,
    shadowColor: '#000000',
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
    overflow: 'hidden',
    zIndex: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  progressText: {
    color: Colors.brandPrimary,
    fontSize: 12,
    fontWeight: '800',
  },
  closeButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: Colors.surfaceSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  closeButtonText: {
    color: Colors.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  body: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  cardScroll: {
    flexGrow: 0,
    marginTop: 12,
  },
  cardContent: {
    paddingBottom: 4,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  actionButton: {
    flex: 1,
  },
});

import { colors } from '@pace-yourself/design-system';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import {
  WATCH_BLADE_HEIGHT,
  WATCH_BLADE_TIP,
  WATCH_BLADE_WIDTH,
  WATCH_SIZE,
  WatchBackBlade,
  WatchBackChevron,
  WatchFace,
  type WatchTone,
} from './trail/WatchButton';
import { bladeChevronColor } from '../../lib/bladeChevron';

/** Visible diameter of the quiet round control (its pressable keeps the 48pt watch box). */
export const QUIET_ACTION_SIZE = 44;
const QUIET_FILL_ALPHA = 0.1;
const QUIET_BORDER_ALPHA = 0.38;

/**
 * `#RGB` / `#RRGGBB` with an alpha channel as `rgba()`. Any other colour
 * string is returned unchanged.
 */
export function withAlpha(color: string, alpha: number): string {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!match) return color;
  const hex = match[1]!.length === 3 ? match[1]!.split('').map((c) => c + c).join('') : match[1]!;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${alpha})`;
}

type BaseProps = Omit<PressableProps, 'children' | 'style'> & {
  accessibilityLabel: string;
  tone?: WatchTone;
  style?: StyleProp<ViewStyle>;
};

type Props = BaseProps & (
  /** Round watch button: thin case ring around a centred push button. */
  | { variant?: 'watch'; icon: ReactNode }
  /**
   * "Back": small wooden sign blade pointing left with a chevron on the
   * plank (the lone pointed plank was not read as "back"). Forest blade by default; on a forest header
   * use `tone="onBrand"` (cream blade); any other tone is ignored.
   * `bladeColor` overrides the fill (organizer themes: on-primary color).
   */
  | { variant: 'back'; icon?: ReactNode; bladeColor?: string }
  /**
   * Quiet control for brand / organizer headers: a 44pt round (or, with a
   * `label`, a 44pt pill) filled with `color` at 10 % and ringed with it at
   * 38 %, icon and label in `color`. `color` is the header's on-primary colour
   * (organizer themes can be light with dark text); defaults to the inverse
   * text colour of forest headers. `tone="danger"` fills it with the danger
   * colour (pass a light icon); other tones are ignored.
   */
  | { variant: 'quiet'; icon: ReactNode; color?: string; label?: ReactNode }
  /**
   * Quiet back for brand / organizer headers: a chevron in `color` followed by
   * an optional `label` (truncated by the caller on one line), no plank.
   * Target at least 44pt; the label slot grows when the pressable is stretched.
   */
  | { variant: 'quietBack'; color?: string; label?: ReactNode }
  /**
   * Flat control for white cards (e.g. the plan card "⋯"): no case, ring or
   * fill at rest, just the icon centred in a 44pt target; pressing tints it
   * with `color` at 10 % (default forest). Tones are ignored.
   */
  | { variant: 'flat'; icon: ReactNode; color?: string }
);

/**
 * Short action, always with an accessibility label. Drawn as a GPS-watch
 * button (48pt). Tones: neutral (white dome), brand (sage dome), danger (red
 * dome: pass a light icon, e.g. `colors.text.inverse`), onBrand (dark watch
 * with cream bezel for forest headers: pass a light icon). On brand headers
 * the `quiet` / `quietBack` variants keep navigation calm; on white cards the
 * `flat` variant is the quietest (icon only).
 */
export function IconAction(allProps: Props) {
  const { accessibilityLabel, tone = 'neutral', variant = 'watch', disabled, style, ...rest } = allProps;
  const {
    bladeColor: bladeColorProp,
    color: quietColorProp,
    icon,
    label,
    ...props
  } = rest as typeof rest & { bladeColor?: string; color?: string; icon?: ReactNode; label?: ReactNode };
  const isBack = variant === 'back';
  const onBrandBack = isBack && tone === 'onBrand';
  const bladeColor = bladeColorProp ?? (onBrandBack ? colors.surface.cream : undefined);
  const quietColor = quietColorProp ?? colors.text.inverse;

  if (variant === 'flat') {
    const flatColor = quietColorProp ?? colors.brand.forest;
    return (
      <Pressable
        {...props}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ ...props.accessibilityState, disabled: Boolean(disabled) }}
        disabled={disabled}
        hitSlop={4}
        style={({ pressed }) => [
          styles.flat,
          pressed && !disabled && { backgroundColor: withAlpha(flatColor, QUIET_FILL_ALPHA) },
          disabled && styles.disabled,
          style,
        ]}
      >
        {icon}
      </Pressable>
    );
  }

  if (variant === 'quiet' || variant === 'quietBack') {
    const isQuietBack = variant === 'quietBack';
    const hasLabel = label !== undefined && label !== null && label !== false;
    const surface = {
      backgroundColor: tone === 'danger' ? colors.semantic.danger : withAlpha(quietColor, QUIET_FILL_ALPHA),
      borderColor: withAlpha(quietColor, QUIET_BORDER_ALPHA),
    };
    return (
      <Pressable
        {...props}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ ...props.accessibilityState, disabled: Boolean(disabled) }}
        disabled={disabled}
        hitSlop={4}
        style={({ pressed }) => [
          isQuietBack ? styles.quietBack : hasLabel ? styles.quietPillBox : styles.quietBox,
          pressed && !disabled && styles.quietPressed,
          disabled && styles.disabled,
          style,
        ]}
      >
        {isQuietBack ? (
          <>
            <WatchBackChevron color={quietColor} size={20} />
            {hasLabel ? <View style={styles.quietBackLabel}>{label}</View> : null}
          </>
        ) : (
          <View style={[hasLabel ? styles.quietPill : styles.quietRound, surface]}>
            {icon}
            {hasLabel ? label : null}
          </View>
        )}
      </Pressable>
    );
  }

  return (
    <Pressable
      {...props}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ ...props.accessibilityState, disabled: Boolean(disabled) }}
      disabled={disabled}
      hitSlop={4}
      style={({ pressed }) => [
        isBack ? styles.blade : styles.watch,
        pressed && !disabled && (isBack ? styles.bladePressed : null),
        disabled && styles.disabled,
        style,
      ]}
    >
      {({ pressed }) => {
        const isPressed = pressed && !disabled;
        return isBack ? (
          <>
            {/* Chevron on the plank (readable on dark and light blades); an explicit icon replaces it. */}
            <WatchBackBlade color={bladeColor} />
            <View style={styles.bladeIcon}>{icon ?? <WatchBackChevron color={bladeChevronColor(bladeColor)} />}</View>
          </>
        ) : (
          // Fixed 48pt box: the face and the icon share one centre even when a
          // caller stretches or pads the pressable.
          <View style={[styles.watchBox, isPressed && styles.watchBoxPressed]}>
            <WatchFace pressed={isPressed} tone={tone} />
            <View style={styles.watchIcon}>{icon}</View>
          </View>
        );
      }}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  watch: {
    width: WATCH_SIZE,
    height: WATCH_SIZE,
    borderRadius: WATCH_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  watchBox: {
    width: WATCH_SIZE,
    height: WATCH_SIZE,
  },
  watchBoxPressed: { transform: [{ scale: 0.96 }] },
  watchIcon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blade: {
    width: WATCH_BLADE_WIDTH,
    height: WATCH_BLADE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: WATCH_BLADE_TIP / 1.6,
    paddingBottom: 3,
  },
  bladeIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  bladePressed: { opacity: 0.85 },
  // Same 48pt box as the watch, so header slots and offsets do not move.
  quietBox: {
    width: WATCH_SIZE,
    height: WATCH_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quietRound: {
    width: QUIET_ACTION_SIZE,
    height: QUIET_ACTION_SIZE,
    borderRadius: QUIET_ACTION_SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quietPillBox: {
    height: WATCH_SIZE,
    justifyContent: 'center',
  },
  quietPill: {
    minHeight: QUIET_ACTION_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: QUIET_ACTION_SIZE / 2,
    borderWidth: 1,
  },
  quietBack: {
    minWidth: WATCH_SIZE,
    minHeight: WATCH_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
  },
  quietBackLabel: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  flat: {
    width: QUIET_ACTION_SIZE,
    height: QUIET_ACTION_SIZE,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quietPressed: { opacity: 0.64 },
  disabled: { opacity: 0.45 },
});

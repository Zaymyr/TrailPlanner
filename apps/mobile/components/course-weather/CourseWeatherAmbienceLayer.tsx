import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';

import { useReduceMotion } from '../../hooks/useReduceMotion';
import type { CourseWeatherAmbience } from '../../lib/courseWeather';

/**
 * Height (px) of one repeating particle tile: taller than any weather band, so two stacked tiles
 * sliding down by one tile always cover the band and the loop has no seam.
 */
const TILE = 132;

type Particle = { left: `${number}%`; top: number };

const RAIN: Particle[] = [
  { left: '4%', top: 10 }, { left: '10%', top: 74 }, { left: '17%', top: 40 }, { left: '23%', top: 108 },
  { left: '30%', top: 22 }, { left: '36%', top: 86 }, { left: '43%', top: 58 }, { left: '49%', top: 122 },
  { left: '55%', top: 4 }, { left: '62%', top: 92 }, { left: '68%', top: 34 }, { left: '74%', top: 68 },
  { left: '81%', top: 116 }, { left: '87%', top: 50 }, { left: '93%', top: 16 }, { left: '97%', top: 98 },
];
const SNOW: (Particle & { size: number })[] = [
  { left: '7%', top: 18, size: 4 }, { left: '18%', top: 92, size: 3 }, { left: '29%', top: 50, size: 5 },
  { left: '41%', top: 118, size: 3 }, { left: '53%', top: 30, size: 4 }, { left: '64%', top: 82, size: 5 },
  { left: '75%', top: 8, size: 3 }, { left: '86%', top: 62, size: 4 }, { left: '94%', top: 108, size: 3 },
];
const STARS: (Particle & { size: number; group: 0 | 1 })[] = [
  { left: '34%', top: 9, size: 2, group: 0 }, { left: '47%', top: 26, size: 3, group: 1 },
  { left: '61%', top: 11, size: 2, group: 1 }, { left: '72%', top: 34, size: 2, group: 0 },
  { left: '84%', top: 15, size: 3, group: 0 }, { left: '93%', top: 40, size: 2, group: 1 },
];
// Wind streaks run in the gaps of the text (top padding, between the two lines, under them), so a
// passing streak never reads as a strikethrough.
const STREAKS: (Particle & { width: number })[] = [
  { left: '12%', top: 4, width: 18 }, { left: '52%', top: 33, width: 14 }, { left: '78%', top: 58, width: 20 },
];

/** A 0 → 1 native-driver loop; parked at 0 (the static frame) when disabled. */
function useLoop(duration: number, enabled: boolean): Animated.Value {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!enabled) {
      value.setValue(0);
      return undefined;
    }
    const animation = Animated.loop(
      Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }),
    );
    animation.start();
    return () => animation.stop();
  }, [duration, enabled, value]);
  return value;
}

/** Two stacked copies of a particle tile sliding down by one tile, forever. */
function Falling({
  progress,
  sway = 0,
  children,
}: {
  progress: Animated.Value;
  /** Sideways drift (px) of the whole tile, back to its start at the end of the loop. */
  sway?: number;
  children: (offsetTop: number) => React.ReactNode;
}) {
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-TILE, 0] });
  const transform: Animated.WithAnimatedArray<{ translateY: Animated.AnimatedInterpolation<number> } | { translateX: Animated.AnimatedInterpolation<number> }> = [{ translateY }];
  if (sway) {
    transform.push({
      translateX: progress.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, sway, 0, -sway, 0] }),
    });
  }
  return (
    <Animated.View style={[styles.fallingLayer, { transform }]}>
      {children(0)}
      {children(TILE)}
    </Animated.View>
  );
}

function Rain({ ink, progress }: { ink: string; progress: Animated.Value }) {
  return (
    <Falling progress={progress}>
      {(offsetTop) => RAIN.map((drop) => (
        <View
          key={`${offsetTop}-${drop.left}`}
          style={[styles.drop, { left: drop.left, top: drop.top + offsetTop, backgroundColor: ink }]}
        />
      ))}
    </Falling>
  );
}

function Snow({ progress }: { progress: Animated.Value }) {
  return (
    <Falling progress={progress} sway={5}>
      {(offsetTop) => SNOW.map((flake) => (
        <View
          key={`${offsetTop}-${flake.left}`}
          style={[
            styles.flake,
            { left: flake.left, top: flake.top + offsetTop, width: flake.size, height: flake.size, borderRadius: flake.size / 2 },
          ]}
        />
      ))}
    </Falling>
  );
}

/**
 * Sun disc in the top-right corner with a halo ring breathing outwards. Under the heat alert
 * (`strong`) the disc is denser and a second, wider ring radiates with the first.
 */
function Sun({ ink, progress, strong }: { ink: string; progress: Animated.Value; strong: boolean }) {
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [1, strong ? 1.9 : 1.8] });
  const opacity = progress.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, strong ? 0.42 : 0.3, 0] });
  const wideScale = progress.interpolate({ inputRange: [0, 1], outputRange: [1.2, 2.8] });
  const wideOpacity = progress.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.26, 0] });
  return (
    <>
      <View style={[styles.sun, { backgroundColor: ink, opacity: strong ? 0.22 : 0.14 }]} />
      <Animated.View style={[styles.sun, styles.halo, { borderColor: ink, opacity, transform: [{ scale }] }]} />
      {strong ? (
        <Animated.View
          style={[styles.sun, styles.halo, { borderColor: ink, opacity: wideOpacity, transform: [{ scale: wideScale }] }]}
        />
      ) : null}
    </>
  );
}

/** Stars in two groups twinkling in turn. */
function Stars({ ink, progress }: { ink: string; progress: Animated.Value }) {
  const groups = [
    progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.25, 0.85, 0.25] }),
    progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.85, 0.25, 0.85] }),
  ] as const;
  return (
    <>
      {groups.map((opacity, group) => (
        <Animated.View key={group} style={[StyleSheet.absoluteFill, { opacity }]}>
          {STARS.filter((star) => star.group === group).map((star) => (
            <View
              key={star.left}
              style={{
                position: 'absolute',
                left: star.left,
                top: star.top,
                width: star.size,
                height: star.size,
                borderRadius: star.size / 2,
                backgroundColor: ink,
              }}
            />
          ))}
        </Animated.View>
      ))}
    </>
  );
}

/** Two flat clouds drifting slowly, back and forth. */
function Clouds({ ink, progress }: { ink: string; progress: Animated.Value }) {
  const translateX = progress.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 18, 0] });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX }] }]}>
      <View style={[styles.cloud, styles.cloudLarge, { backgroundColor: ink }]} />
      <View style={[styles.cloud, styles.cloudSmall, { backgroundColor: ink }]} />
    </Animated.View>
  );
}

/** Lightning: a brief double flash once per loop. */
function Flash({ progress }: { progress: Animated.Value }) {
  const opacity = progress.interpolate({
    inputRange: [0, 0.8, 0.82, 0.86, 0.88, 0.94, 1],
    outputRange: [0, 0, 0.5, 0.08, 0.38, 0, 0],
  });
  return <Animated.View style={[StyleSheet.absoluteFill, styles.flash, { opacity }]} />;
}

/** Strong wind: streaks crossing the band; two copies side by side keep the loop seamless. */
function Streaks({ ink, progress, width }: { ink: string; progress: Animated.Value; width: number }) {
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, width] });
  return (
    <Animated.View style={[styles.streakLayer, { left: -width, width: width * 2, transform: [{ translateX }] }]}>
      {[0, width].map((offsetLeft) => (
        <View key={offsetLeft} style={[styles.streakTile, { left: offsetLeft, width }]}>
          {STREAKS.map((streak) => (
            <View
              key={streak.left}
              style={[styles.streak, { left: streak.left, top: streak.top, width: streak.width, backgroundColor: ink }]}
            />
          ))}
        </View>
      ))}
    </Animated.View>
  );
}

const MOOD_LOOP_MS: Record<CourseWeatherAmbience['mood'], number> = {
  storm: 620,
  rain: 880,
  snow: 6400,
  heat: 2800,
  sun: 4200,
  night: 3600,
  cloud: 11000,
};

/**
 * Ambient weather of a sky band: a light loop behind its text (rain falling, snow drifting, a sun
 * halo, a radiating sun under heat, twinkling stars, drifting clouds, lightning, wind streaks). Decorative only:
 * hidden from touch and accessibility, native-driver transforms and opacity on plain views, one
 * loop per band (two for a storm or strong wind), still under the OS « reduce motion » setting.
 */
export function CourseWeatherAmbienceLayer({ ambience, ink }: { ambience: CourseWeatherAmbience; ink: string }) {
  const reduceMotion = useReduceMotion();
  const animated = !reduceMotion;
  const { mood, windy } = ambience;
  const progress = useLoop(MOOD_LOOP_MS[mood], animated);
  const flash = useLoop(4600, animated && mood === 'storm');
  const gust = useLoop(1500, animated && windy);
  const [width, setWidth] = useState(0);
  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setWidth((current) => (current === next ? current : next));
  };

  return (
    <View
      accessibilityElementsHidden
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      // Only the wind streaks need the band width.
      onLayout={windy ? onLayout : undefined}
      pointerEvents="none"
      style={styles.layer}
      testID={`course-weather-ambience-${mood}`}
    >
      {mood === 'rain' || mood === 'storm' ? <Rain ink={ink} progress={progress} /> : null}
      {mood === 'snow' ? <Snow progress={progress} /> : null}
      {mood === 'sun' || mood === 'heat' ? <Sun ink={ink} progress={progress} strong={mood === 'heat'} /> : null}
      {mood === 'night' ? <Stars ink={ink} progress={progress} /> : null}
      {mood === 'cloud' ? <Clouds ink={ink} progress={progress} /> : null}
      {windy && width > 0 ? <Streaks ink={ink} progress={gust} width={width} /> : null}
      {mood === 'storm' ? <Flash progress={flash} /> : null}
    </View>
  );
}

const absolute: ViewStyle = { position: 'absolute' };

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  fallingLayer: { ...absolute, left: 0, right: 0, top: 0, height: TILE * 2 },
  drop: { ...absolute, width: 1.5, height: 11, borderRadius: 1, opacity: 0.3, transform: [{ rotate: '14deg' }] },
  flake: { ...absolute, backgroundColor: '#FFFFFF', opacity: 0.95 },
  sun: { ...absolute, right: -18, top: -18, width: 60, height: 60, borderRadius: 30 },
  halo: { backgroundColor: 'transparent', borderWidth: 2 },
  cloud: { ...absolute, opacity: 0.1 },
  cloudLarge: { right: 26, top: 9, width: 54, height: 18, borderRadius: 9 },
  cloudSmall: { right: 76, top: 22, width: 34, height: 12, borderRadius: 6 },
  flash: { backgroundColor: '#FFFFFF' },
  streakLayer: { ...absolute, top: 0, bottom: 0 },
  streakTile: { ...absolute, top: 0, bottom: 0 },
  streak: { ...absolute, height: 1.5, borderRadius: 1, opacity: 0.22 },
});

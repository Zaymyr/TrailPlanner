import { colors, mobileComponents } from '@pace-yourself/design-system';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Line } from 'react-native-svg';

const { railWidth, dash, gap } = mobileComponents.timeline;

type RailProps = {
  color?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Dotted vertical trail line linking timeline steps (ravitos, supporter
 * points, onboarding steps). It stretches to fill its parent: position it
 * absolutely or give it a height. Decorative only.
 * The line is drawn at the measured height: on a phone, a line in percent keeps
 * its first length when the parent grows afterwards.
 */
export function TrailRail({ color = colors.border.strong, style }: RailProps) {
  const [height, setHeight] = useState<number | null>(null);
  return (
    <View
      accessible={false}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.rail, style]}
    >
      <Svg height={height ?? '100%'} key={height ?? 'unmeasured'} style={styles.line} width={railWidth}>
        <Line
          stroke={color}
          strokeDasharray={[dash, gap]}
          strokeLinecap="round"
          strokeWidth={railWidth}
          x1={railWidth / 2}
          x2={railWidth / 2}
          y1={railWidth}
          y2={height ?? '100%'}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { width: railWidth, alignItems: 'center' },
  // Out of the flow, so that a measured line never holds its parent open.
  line: { position: 'absolute', top: 0, left: 0 },
});

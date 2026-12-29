import { colors, radius, spacing } from '@pace-yourself/design-system';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '../themed/Text';

type Props<T extends string> = {
  options: readonly { key: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
  accessibilityLabel: string;
  testID?: string;
};

/** Two or three exclusive answers side by side. */
export function SegmentedChoice<T extends string>({ options, value, onChange, disabled, accessibilityLabel, testID }: Props<T>) {
  return (
    <View accessibilityLabel={accessibilityLabel} accessibilityRole="radiogroup" style={styles.row}>
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            accessibilityRole="radio"
            accessibilityState={{ checked: selected, disabled }}
            disabled={disabled}
            key={option.key}
            onPress={() => onChange(option.key)}
            style={({ pressed }) => [styles.option, selected && styles.selected, (pressed || disabled) && styles.dimmed]}
            testID={testID ? `${testID}-${option.key}` : undefined}
          >
            <Text maxFontSizeMultiplier={1.3} size="sm" style={[styles.label, selected && styles.labelSelected]} weight="bold">
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing[2] },
  option: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: colors.border.strong,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.white,
  },
  selected: { borderColor: colors.brand.forest, backgroundColor: colors.brand.forest },
  dimmed: { opacity: 0.7 },
  label: { color: colors.brand.forest, textAlign: 'center' },
  labelSelected: { color: colors.text.inverse },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, spacing } from '@pace-yourself/design-system';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '../themed/Text';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  first?: boolean;
  testID?: string;
};

/** One action of a sheet, as a list row. */
export function SheetRow({ icon, label, onPress, disabled, first, testID }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !first && styles.divider, (pressed || disabled) && styles.dimmed]}
      testID={testID}
    >
      <Ionicons color={colors.brand.forest} name={icon} size={20} />
      <Text style={styles.label} weight="semibold">{label}</Text>
      <Ionicons color={colors.text.tertiary} name="chevron-forward" size={17} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 50, paddingVertical: spacing[2] },
  divider: { borderTopWidth: 1, borderTopColor: colors.border.subtle },
  dimmed: { opacity: 0.6 },
  label: { flex: 1 },
});

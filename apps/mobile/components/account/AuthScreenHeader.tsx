import { spacing } from '@pace-yourself/design-system';
import { StyleSheet, View } from 'react-native';

import { Colors } from '../../constants/colors';
import { IconAction } from '../themed/IconAction';
import { Text } from '../themed/Text';

type Props = {
  /** Screen heading under the brand line ("Crée ton compte", "Connecte-toi"). */
  title: string;
  /** Shows the back blade top left when provided. */
  onBack?: () => void;
  backLabel: string;
  backTestID?: string;
};

/**
 * Compact header of the sign-in and sign-up screens: back blade, small brand line and
 * the screen heading, so the form stays visible without scrolling on a 360 x 740 dp phone.
 */
export function AuthScreenHeader({ title, onBack, backLabel, backTestID }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        {onBack ? (
          <IconAction accessibilityLabel={backLabel} onPress={onBack} testID={backTestID} variant="back" />
        ) : null}
        <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.brand} weight="bold">
          Pace Yourself
        </Text>
      </View>
      <Text accessibilityRole="header" style={styles.title} weight="bold">
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing[3], marginBottom: spacing[4] },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 44 },
  brand: { color: Colors.brandPrimary, fontSize: 17 },
  title: { color: Colors.textPrimary, fontSize: 26, lineHeight: 32 },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, shadows, spacing } from '@pace-yourself/design-system';
import { Pressable, StyleSheet, View } from 'react-native';

import type { MobileTranslations } from '../../locales/types';
import { Text } from '../themed/Text';

export const CATALOG_TOGGLE_HEIGHT = 48;
export const CATALOG_TOGGLE_BOTTOM = spacing[4];

export type CatalogView = 'list' | 'map';

type Props = {
  view: CatalogView;
  text: MobileTranslations['catalog']['explore'];
  onChange: (view: CatalogView) => void;
};

/** Floating « Carte » / « Liste » pill, centred above the tab bar: the right edge stays free. */
export function CatalogViewToggle({ view, text, onChange }: Props) {
  const isMap = view === 'map';
  return (
    <View pointerEvents="box-none" style={styles.host}>
      <Pressable
        accessibilityLabel={isMap ? text.viewListA11y : text.viewMapA11y}
        accessibilityRole="button"
        onPress={() => onChange(isMap ? 'list' : 'map')}
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
        testID="catalog-view-toggle"
      >
        <Ionicons color={colors.text.inverse} name={isMap ? 'list-outline' : 'map-outline'} size={20} />
        <Text maxFontSizeMultiplier={1.3} tone="inverse" weight="bold">{isMap ? text.viewList : text.viewMap}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: CATALOG_TOGGLE_BOTTOM,
    alignItems: 'center',
  },
  pill: {
    minHeight: CATALOG_TOGGLE_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[5],
    borderRadius: 999,
    backgroundColor: colors.brand.forestDark,
    boxShadow: shadows.md,
  },
  pressed: { opacity: 0.85 },
});

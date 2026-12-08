import Ionicons from '@expo/vector-icons/Ionicons';
import { TouchableOpacity, View } from 'react-native';

import {
  POWDER_DOSE_STEP_GRAMS,
  getPowderDoseRatio,
  isDosableByWeight,
  resolvePowderDoseGrams,
  setPowderDose,
  type PowderDoses,
} from '../../../../packages/shared/src/plan-timeline/powder-dosing';
import { Colors } from '../../constants/colors';
import { useI18n } from '../../lib/i18n';
import { Text } from '../themed/Text';
import type { PlanProduct } from './contracts';
import { styles } from './styles';

type Props = {
  /** Products at their label serving (before plan doses). */
  labelProductMap: Record<string, PlanProduct>;
  /** Products used in the plan supplies or favorited, in display order. */
  candidateProductIds: string[];
  doses: PowderDoses | undefined;
  onChange: (next: PowderDoses | undefined) => void;
};

const fill = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce((text, [key, value]) => text.replace(`{${key}}`, String(value)), template);

/**
 * Weight dosing of drink mixes and electrolytes: one 44-point stepper per powder with a known
 * label serving weight. Renders nothing when the plan has no such powder.
 */
export function PowderDosesControls({ labelProductMap, candidateProductIds, doses, onChange }: Props) {
  const { t } = useI18n();
  const copy = t.powderDoses;
  const products = Array.from(new Set(candidateProductIds))
    .map((id) => labelProductMap[id])
    .filter((product): product is PlanProduct =>
      Boolean(product && isDosableByWeight(product.fuel_type, product.serving_size_g)),
    );

  if (products.length === 0) return null;

  return (
    <View style={{ marginTop: 16 }}>
      <Text style={styles.label}>{copy.title}</Text>
      <Text style={styles.waterBagHint}>{copy.help}</Text>
      {products.map((product) => {
        const serving = product.serving_size_g as number;
        const dose = resolvePowderDoseGrams(product.id, product.fuel_type, serving, doses) ?? serving;
        const ratio = getPowderDoseRatio(product.id, product.fuel_type, serving, doses);
        const isCustom = dose !== Math.round(serving);
        const change = (delta: number) => onChange(setPowderDose(doses, product.id, dose + delta, serving));

        return (
          <View key={product.id} style={[styles.autoFillLimitRow, { paddingHorizontal: 0 }]}>
            <View style={styles.autoFillLimitInfo}>
              <Text style={styles.autoFillLimitName} numberOfLines={2}>{product.name}</Text>
              <Text style={styles.autoFillLimitMeta} numberOfLines={2}>
                {fill(copy.labelServing, { grams: Math.round(serving) })} ·{' '}
                {fill(copy.perUnit, {
                  carbs: Math.round((product.carbs_g ?? 0) * ratio),
                  sodium: Math.round((product.sodium_mg ?? 0) * ratio),
                })}
              </Text>
              {isCustom ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={() => onChange(setPowderDose(doses, product.id, null, serving))}
                  style={styles.autoFillUnlimitedButton}
                >
                  <Text style={[styles.autoFillLimitBadge, styles.autoFillLimitBadgeActive]}>{copy.reset}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={styles.autoFillQuantityStepper}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={fill(copy.decrease, { product: product.name })}
                onPress={() => change(-POWDER_DOSE_STEP_GRAMS)}
                style={styles.autoFillQuantityButton}
              >
                <Ionicons color={Colors.brandPrimary} name="remove" size={18} />
              </TouchableOpacity>
              <View
                accessible
                accessibilityLabel={fill(copy.accessibilityValue, { product: product.name, grams: dose })}
                style={[styles.autoFillQuantityValue, { width: 56 }]}
              >
                <Text style={styles.autoFillQuantityValueText}>{dose} g</Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={fill(copy.increase, { product: product.name })}
                onPress={() => change(POWDER_DOSE_STEP_GRAMS)}
                style={styles.autoFillQuantityButton}
              >
                <Ionicons color={Colors.brandPrimary} name="add" size={18} />
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </View>
  );
}

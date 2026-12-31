import Ionicons from '@expo/vector-icons/Ionicons';
import { colors } from '@pace-yourself/design-system';
import { forwardRef, type ComponentProps } from 'react';
import { Pressable, StyleSheet, type TextInput } from 'react-native';

import { useI18n } from '../../lib/i18n';
import { Field } from './Field';

type Props = Omit<
  ComponentProps<typeof Field>,
  'error' | 'helper' | 'label' | 'leading' | 'onChangeText' | 'unit' | 'value' | 'variant'
> & {
  onChangeText: (value: string) => void;
  placeholder: string;
  value: string;
};

/** The one search field of the app: magnifier, 48-point shell and a clear button once text is typed. */
export const SearchField = forwardRef<TextInput, Props>(function SearchField(
  { accessibilityLabel, onChangeText, placeholder, trailing, value, ...props },
  ref,
) {
  const { t } = useI18n();

  return (
    <Field
      autoCorrect={false}
      returnKeyType="search"
      {...props}
      accessibilityLabel={accessibilityLabel ?? placeholder}
      leading={<Ionicons color={colors.text.tertiary} name="search" size={18} />}
      onChangeText={onChangeText}
      placeholder={placeholder}
      ref={ref}
      trailing={trailing ?? (value ? (
        <Pressable
          accessibilityLabel={t.common.clearSearch}
          accessibilityRole="button"
          hitSlop={8}
          onPress={() => onChangeText('')}
          style={styles.clear}
        >
          <Ionicons color={colors.text.tertiary} name="close-circle" size={20} />
        </Pressable>
      ) : null)}
      value={value}
      variant="search"
    />
  );
});

const styles = StyleSheet.create({
  clear: {
    width: 40,
    height: 40,
    marginRight: -10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

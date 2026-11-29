import { useState } from 'react';
import { Pressable, StyleSheet, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { Colors } from '../../constants/colors';
import { Field } from '../themed/Field';
import { Text } from '../themed/Text';

type Props = Omit<TextInputProps, 'secureTextEntry'> & {
  label: string;
  helper?: string;
  showLabel: string;
  hideLabel: string;
  containerStyle?: StyleProp<ViewStyle>;
};

/** Password input with its label above, an optional rule below and a show / hide toggle. */
export function PasswordField({ label, helper, showLabel, hideLabel, containerStyle, ...inputProps }: Props) {
  const [visible, setVisible] = useState(false);
  const toggleLabel = visible ? hideLabel : showLabel;

  return (
    <Field
      {...inputProps}
      autoCapitalize="none"
      autoCorrect={false}
      containerStyle={containerStyle}
      helper={helper}
      label={label}
      secureTextEntry={!visible}
      trailing={
        <Pressable
          accessibilityLabel={`${toggleLabel} ${label.toLowerCase()}`}
          accessibilityRole="button"
          accessibilityState={{ checked: visible }}
          hitSlop={8}
          onPress={() => setVisible((current) => !current)}
          style={styles.toggle}
        >
          <Text style={styles.toggleText} weight="bold">
            {toggleLabel}
          </Text>
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  toggle: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  toggleText: { color: Colors.brandPrimary, fontSize: 14 },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors } from '../../constants/colors';
import { Card } from '../themed/Card';
import { Text } from '../themed/Text';

type ProfileCollapsibleGroupProps = {
  children: ReactNode;
  expanded: boolean;
  onToggle: () => void;
  subtitle?: string;
  title: string;
};

/** Folds optional settings under a header so they do not read as a form to fill in. */
function ProfileCollapsibleGroupComponent({
  children,
  expanded,
  onToggle,
  subtitle,
  title,
}: ProfileCollapsibleGroupProps) {
  return (
    <View style={styles.group}>
      <Card variationKey="profile-collapsible-group">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          onPress={onToggle}
          style={styles.header}
        >
          <View style={styles.headerCopy}>
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
          <Ionicons
            color={Colors.textSecondary}
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={20}
          />
        </Pressable>
      </Card>
      {expanded ? children : null}
    </View>
  );
}

export const ProfileCollapsibleGroup = memo(ProfileCollapsibleGroupComponent);

const styles = StyleSheet.create({
  group: {
    gap: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 44,
  },
  headerCopy: {
    flex: 1,
    gap: 4,
  },
  title: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
});

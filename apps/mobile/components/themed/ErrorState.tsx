import { spacing } from '@pace-yourself/design-system';
import {
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Button } from './Button';
import { Heading } from './Heading';
import { Text } from './Text';
import { TopoCard } from './TopoCard';
import { TrailBlaze } from './TrailBlaze';

type Props = {
  title: string;
  description?: string;
  retryLabel?: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  /**
   * Retry look: `secondary` (ticket, default) or `primary` when retrying is
   * the screen's one main action (a full-screen error).
   */
  retryVariant?: 'primary' | 'secondary';
  /** Optional quiet exit under the retry (ghost action, e.g. « Revenir aux plans »). */
  exitLabel?: string;
  onExit?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function ErrorState({
  title,
  description,
  retryLabel,
  onRetry,
  isRetrying = false,
  retryVariant = 'secondary',
  exitLabel,
  onExit,
  style,
  testID,
}: Props) {
  return (
    <TopoCard
      accessibilityRole="alert"
      surface="danger"
      variant="signature"
      style={[styles.container, style]}
      testID={testID}
    >
      <TrailBlaze size="lg" style={styles.icon} tone="danger" />
      <Heading style={styles.centered} variant="h3">{title}</Heading>
      {description ? <Text tone="secondary" style={styles.description}>{description}</Text> : null}
      {onRetry && retryLabel ? (
        <Button isLoading={isRetrying} onPress={onRetry} style={styles.action} variant={retryVariant}>
          {retryLabel}
        </Button>
      ) : null}
      {onExit && exitLabel ? (
        <Button onPress={onExit} style={styles.exit} variant="ghost">
          {exitLabel}
        </Button>
      ) : null}
    </TopoCard>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 180,
    padding: spacing[5],
  },
  icon: {
    marginBottom: spacing[3],
  },
  centered: {
    textAlign: 'center',
  },
  description: {
    marginTop: spacing[2],
    maxWidth: 320,
    textAlign: 'center',
  },
  action: {
    marginTop: spacing[4],
  },
  exit: {
    marginTop: spacing[2],
  },
});

import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '../../constants/colors';
import { useI18n } from '../../lib/i18n';
import { SheetHeader } from './SheetHeader';
import { Text } from './Text';

/** Share of the screen height a detail sheet may cover. */
const MAX_HEIGHT_RATIO = 0.85;

type DetailSheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string | null;
  children: ReactNode;
  /** Actions pinned under the scrollable body (directions, website, call...). */
  footer?: ReactNode;
  /** Spoken label of the close button; defaults to the shared "Close" copy. */
  closeLabel?: string;
  /** Set when the sheet holds text fields: it stays above the keyboard. */
  avoidKeyboard?: boolean;
  testID?: string;
};

/**
 * Bottom sheet showing the full detail of a list item: secondary info and
 * organizer free text that would otherwise need an inline collapse. Keep one
 * sheet per screen or section, driven by a `selectedItem | null` state, and
 * never render it inside another `Modal` (iOS cannot stack two modals).
 */
export function DetailSheet({ visible, onClose, title, subtitle, children, footer, closeLabel, avoidKeyboard = false, testID }: DetailSheetProps) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} enabled={avoidKeyboard} style={styles.wrapper}>
        <Pressable accessible={false} importantForAccessibility="no" onPress={onClose} style={styles.overlay} />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { maxHeight: Math.round(height * MAX_HEIGHT_RATIO), paddingBottom: Math.max(insets.bottom, 16) }]}
          testID={testID}
        >
          <SheetHeader
            closeLabel={closeLabel ?? t.common.close}
            closeTestID={testID ? `${testID}-close` : undefined}
            onClose={onClose}
            style={styles.header}
            subtitle={subtitle}
            title={title}
          />
          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.scroll}>
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/**
 * The `selectedItem | null` state of a detail sheet. The item outlives `close()`
 * so the sheet keeps its content while it slides out.
 */
export function useDetailSheetItem<T>() {
  const [state, setState] = useState<{ item: T | null; visible: boolean }>({ item: null, visible: false });
  const open = useCallback((item: T) => setState({ item, visible: true }), []);
  const close = useCallback(() => setState((current) => ({ ...current, visible: false })), []);
  return { item: state.item, visible: state.visible && state.item !== null, open, close };
}

/** One fact of a detail sheet: icon, optional small label, selectable value and optional trailing action. */
export function DetailSheetRow({
  icon,
  label,
  value,
  trailing,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label?: string | null;
  value: string;
  trailing?: ReactNode;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons color={Colors.brandPrimary} name={icon} size={17} />
      </View>
      <View style={styles.rowCopy}>
        {label ? <Text style={styles.rowLabel}>{label}</Text> : null}
        <Text selectable style={styles.rowValue}>{value}</Text>
      </View>
      {trailing}
    </View>
  );
}

/** Organizer free text shown in full: never clamped, selectable. */
export function DetailSheetNote({ children, label }: { children: string; label?: string | null }) {
  return (
    <View style={styles.note}>
      {label ? <Text style={styles.rowLabel}>{label}</Text> : null}
      <Text selectable style={styles.noteText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, justifyContent: 'flex-end' },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15, 23, 42, 0.35)' },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: Colors.border,
  },
  header: { paddingHorizontal: 20, paddingBottom: 14 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingHorizontal: 20, paddingBottom: 12, gap: 14 },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  rowIcon: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: Colors.brandSurface },
  rowCopy: { flex: 1, minWidth: 0, gap: 2, justifyContent: 'center', minHeight: 32 },
  rowLabel: { color: Colors.textSecondary, fontSize: 12, lineHeight: 16, fontWeight: '700' },
  rowValue: { color: Colors.textPrimary, fontSize: 15, lineHeight: 21, fontWeight: '600' },
  note: { gap: 4 },
  noteText: { color: Colors.textPrimary, fontSize: 15, lineHeight: 22 },
});

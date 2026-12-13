import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';
import type { PosProduct } from '@/shared/types/product.types';

interface ProductActionSheetProps {
  product: PosProduct | null;
  onClose: () => void;
  onEdit: (product: PosProduct) => void;
  onDelete: (product: PosProduct) => void;
}

export function ProductActionSheet({
  product,
  onClose,
  onEdit,
  onDelete,
}: ProductActionSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  if (!product) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              paddingBottom: Math.max(insets.bottom, Spacing.four),
            },
          ]}>
          <View style={styles.handle} />

          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            {product.name}
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>Choose an action</Text>

          <View style={styles.actions}>
            <Pressable
              onPress={() => {
                onClose();
                onEdit(product);
              }}
              style={[styles.actionBtn, { backgroundColor: theme.backgroundElement }]}>
              <SymbolView
                name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
                size={18}
                tintColor={theme.text}
              />
              <Text style={[styles.actionText, { color: theme.text }]}>Edit Product</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onClose();
                onDelete(product);
              }}
              style={[styles.actionBtn, styles.deleteBtn]}>
              <SymbolView
                name={{ ios: 'trash', android: 'delete', web: 'delete' }}
                size={18}
                tintColor="#DC2626"
              />
              <Text style={[styles.actionText, styles.deleteText]}>Delete Product</Text>
            </Pressable>

            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={[styles.cancelText, { color: theme.textSecondary }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: Spacing.three,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: Spacing.three,
  },
  actions: {
    gap: Spacing.two,
  },
  actionBtn: {
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionText: {
    fontSize: 15,
    fontWeight: '600',
  },
  deleteBtn: {
    backgroundColor: 'rgba(220, 38, 38, 0.1)',
  },
  deleteText: {
    color: '#DC2626',
  },
  cancelBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

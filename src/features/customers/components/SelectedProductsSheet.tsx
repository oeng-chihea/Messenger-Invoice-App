import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';
import type { PosProduct } from '@/shared/types/product.types';

interface SelectedProductsSheetProps {
  visible: boolean;
  selectedProducts: PosProduct[];
  onClose: () => void;
  onRemoveProduct: (productId: number) => void;
  onClearAll: () => void;
}

export function SelectedProductsSheet({
  visible,
  selectedProducts,
  onClose,
  onRemoveProduct,
  onClearAll,
}: SelectedProductsSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  if (!visible) return null;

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

          <Text style={[styles.title, { color: theme.text }]}>
            Selected Products ({selectedProducts.length})
          </Text>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            Products queued for the next customer
          </Text>

          <FlatList
            data={selectedProducts}
            keyExtractor={(product) => String(product.id)}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            renderItem={({ item: product }) => (
              <View style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
                <View style={styles.rowInfo}>
                  <Text style={[styles.rowText, { color: theme.text }]} numberOfLines={1}>
                    {product.name}
                  </Text>
                  {product.name_kh ? (
                    <Text
                      style={[styles.rowSubText, { color: theme.textSecondary }]}
                      numberOfLines={1}>
                      {product.name_kh}
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => onRemoveProduct(product.id)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${product.name}`}>
                  <SymbolView
                    name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
                    size={18}
                    tintColor={theme.textSecondary}
                  />
                </Pressable>
              </View>
            )}
          />

          <View style={styles.actions}>
            <Pressable
              onPress={onClearAll}
              accessibilityRole="button"
              style={[styles.actionBtn, styles.clearBtn]}>
              <Text style={styles.clearBtnText}>Clear All</Text>
            </Pressable>

            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              style={[styles.actionBtn, { backgroundColor: theme.text }]}>
              <Text style={[styles.doneBtnText, { color: theme.background }]}>Done</Text>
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
    maxHeight: '65%',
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
    fontFamily: Fonts?.sans,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 2,
    marginBottom: Spacing.three,
  },
  list: {
    maxHeight: 240,
  },
  listContent: {
    gap: Spacing.two,
    paddingBottom: Spacing.three,
  },
  row: {
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  rowInfo: {
    flex: 1,
  },
  rowText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: Fonts?.sans,
  },
  rowSubText: {
    fontSize: 12,
    marginTop: 2,
    fontFamily: Fonts?.sans,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  actionBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtn: {
    backgroundColor: 'rgba(220, 38, 38, 0.1)',
  },
  clearBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },
  doneBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
});

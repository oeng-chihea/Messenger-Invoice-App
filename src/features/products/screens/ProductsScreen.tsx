import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/features/auth';
import { deletePosProduct } from '@/features/products/api/products.api';
import { CreateProductSheet } from '@/features/products/components/CreateProductSheet';
import { ProductActionSheet } from '@/features/products/components/ProductActionSheet';
import { ProductCard } from '@/features/products/components/ProductCard';
import { usePosProducts } from '@/features/products/hooks/usePosProducts';
import {
  FLOATING_TAB_BAR_BOX_HEIGHT,
  FLOATING_TAB_BAR_HEIGHT,
} from '@/shared/components/FloatingTabBar';
import { ROUTES } from '@/shared/constants/routes';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useDialog } from '@/shared/context/DialogContext';
import { useOrderSelection } from '@/shared/context/OrderSelectionContext';
import { useTheme } from '@/shared/hooks/use-theme';
import type { PosProduct } from '@/shared/types/product.types';

const SCROLL_TOP_THRESHOLD = 250;

function formatPrice(value: string | number): string {
  const n = Number(value) || 0;
  return `${Math.round(n).toLocaleString()}៛`;
}

export default function ProductsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { hasPermission } = useAuth();
  const listRef = useRef<FlatList<PosProduct>>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const {
    selectedProducts,
    toggleProduct: toggleSelect,
    removeProduct: removeSelectedProduct,
    updateSelectedProduct,
    clearProducts: clearSelection,
  } = useOrderSelection();
  const [actionProduct, setActionProduct] = useState<PosProduct | null>(null);
  const [editingProduct, setEditingProduct] = useState<PosProduct | null>(null);
  const dialog = useDialog();
  const scrollTopAnim = useSharedValue(0);
  const canManage = hasPermission('add_product');
  const {
    products,
    totalCount,
    search,
    setSearch,
    loading,
    refreshing,
    error,
    reload,
    refresh,
    updateProduct,
    removeProduct,
  } = usePosProducts();

  const selectedIds = useMemo(
    () => new Set(selectedProducts.map((item) => item.id)),
    [selectedProducts]
  );

  //edit
  const handleEdit = useCallback((product: PosProduct) => {
    setEditingProduct(product);
  }, []);

  const handleProductUpdated = useCallback(
    (updated: PosProduct) => {
      updateProduct(updated);
      updateSelectedProduct(updated);
      dialog.success({
        title: 'Product Updated',
        subtitle: `"${updated.name}" has been updated.`,
        details: [
          { label: 'Name', value: updated.name },
          ...(updated.name_kh ? [{ label: 'Khmer Name', value: updated.name_kh }] : []),
          { label: 'Price', value: formatPrice(updated.price) },
          { label: 'Stock', value: String(updated.stock_quantity ?? 0) },
        ],
      });
    },
    [dialog, updateProduct, updateSelectedProduct]
  );
  //end

  //delete
  const handleDelete = useCallback(
    (product: PosProduct) => {
      dialog.confirm({
        variant: 'danger',
        icon: { ios: 'trash', android: 'delete', web: 'delete' },
        title: 'Delete Product?',
        subtitle: `Are you sure you want to delete "${product.name}"? This action cannot be undone.`,
        cancelLabel: 'Cancel',
        confirmLabel: 'Delete',
        destructive: true,
        onConfirm: async () => {
          await deletePosProduct(product.id);
          removeProduct(product.id);
          removeSelectedProduct(product.id);
          dialog.success({
            title: 'Product Deleted',
            subtitle: `"${product.name}" has been removed.`,
          });
        },
      });
    },
    [dialog, removeProduct, removeSelectedProduct]
  );
  //end

  
  // scroll to top
  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const shouldShow = event.nativeEvent.contentOffset.y > SCROLL_TOP_THRESHOLD;
    setShowScrollTop((prev) => (prev === shouldShow ? prev : shouldShow));
  }, []);

  const scrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);

  useEffect(() => {
    scrollTopAnim.value = showScrollTop
      ? withSpring(1, { damping: 16, stiffness: 220 })
      : withTiming(0, { duration: 160 });
  }, [showScrollTop, scrollTopAnim]);

  const scrollTopAnimatedStyle = useAnimatedStyle(() => ({
    opacity: scrollTopAnim.value,
    transform: [
      { translateY: interpolate(scrollTopAnim.value, [0, 1], [16, 0], Extrapolation.CLAMP) },
      { scale: interpolate(scrollTopAnim.value, [0, 1], [0.85, 1], Extrapolation.CLAMP) },
    ],
  }));


  // select product and then pop up
  const hasSelection = selectedProducts.length > 0;
  const tabBarTop = Math.max(insets.bottom, 12) + FLOATING_TAB_BAR_BOX_HEIGHT;
  const actionBarBottom = tabBarTop + Spacing.three;
  const scrollTopBottom = hasSelection ? actionBarBottom + 64 : tabBarTop + Spacing.three;
  const actionBarAnim = useSharedValue(0);

  const handleNavigateSelected = useCallback(() => {
    if (selectedProducts.length === 0) return;
    router.navigate(ROUTES.TABS.CUSTOMERS);
  }, [selectedProducts.length]);

  useEffect(() => {
    actionBarAnim.value = hasSelection
      ? withSpring(1, { damping: 16, stiffness: 220 })
      : withTiming(0, { duration: 160 });
  }, [hasSelection, actionBarAnim]);

  const actionBarAnimatedStyle = useAnimatedStyle(() => ({
    opacity: actionBarAnim.value,
    transform: [
      { translateY: interpolate(actionBarAnim.value, [0, 1], [24, 0], Extrapolation.CLAMP) },
      { scale: interpolate(actionBarAnim.value, [0, 1], [0.95, 1], Extrapolation.CLAMP) },
    ],
  }));
  //end 

  
  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Products</Text>
        <View style={styles.subtitleRow}>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {selectedProducts.length > 0
              ? `${selectedProducts.length} selected`
              : `${products.length} of ${totalCount} items`}
          </Text>
          {selectedProducts.length > 0 ? (
            <Pressable onPress={clearSelection} hitSlop={8}>
              <Text style={[styles.clearText, { color: theme.text }]}>· Clear</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.searchWrap}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name, Khmer name, or barcode..."
          placeholderTextColor={theme.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          style={[
            styles.searchInput,
            { backgroundColor: theme.backgroundElement, color: theme.text },
          ]}
        />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.text} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: theme.text }]}>{error}</Text>
          <Pressable
            onPress={reload}
            style={[styles.retryBtn, { backgroundColor: theme.text }]}>
            <Text style={[styles.retryText, { color: theme.background }]}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={products}
          extraData={selectedIds}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          keyExtractor={(item) => String(item.id)}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.text} />
          }
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              selected={selectedIds.has(item.id)}
              onToggle={toggleSelect}
              onMore={canManage ? setActionProduct : undefined}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                No products found
              </Text>
            </View>
          }
        />
      )}

      <Animated.View
        pointerEvents={showScrollTop ? 'auto' : 'none'}
        style={[
          styles.scrollTopWrap,
          { bottom: scrollTopBottom },
          scrollTopAnimatedStyle,
        ]}>
        <Pressable
          onPress={scrollToTop}
          accessibilityLabel="Scroll to top"
          style={[
            styles.scrollTopBtn,
            { backgroundColor: theme.background, borderColor: theme.text },
          ]}>
          <Text style={[styles.scrollTopIcon, { color: theme.text }]}>↑</Text>
        </Pressable>
      </Animated.View>

      <Animated.View
        pointerEvents={hasSelection ? 'auto' : 'none'}
        style={[
          styles.actionBarWrap,
          { bottom: actionBarBottom },
          actionBarAnimatedStyle,
        ]}>
        <View style={[styles.actionBar, { backgroundColor: theme.text }]}>
          <Pressable
            onPress={clearSelection}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Clear all selected products"
            style={({ pressed }) => [
              styles.clearAllBtn,
              { opacity: pressed ? 0.65 : 1 },
            ]}>
            <SymbolView
              name={{ ios: 'xmark', android: 'close', web: 'close' }}
              size={14}
              tintColor={theme.background}
              weight="bold"
            />
            <Text style={[styles.clearAllText, { color: theme.background }]}>Clear</Text>
          </Pressable>

          <View style={[styles.actionDivider, { backgroundColor: theme.background }]} />

          <Pressable
            onPress={handleNavigateSelected}
            accessibilityRole="button"
            accessibilityLabel={`Continue with ${selectedProducts.length} selected products`}
            style={({ pressed }) => [
              styles.continueBtn,
              { opacity: pressed ? 0.75 : 1 },
            ]}>
            <View style={styles.actionBtnLeft}>
              <View style={[styles.countBadge, { backgroundColor: theme.background }]}>
                <Text style={[styles.countBadgeText, { color: theme.text }]}>
                  {selectedProducts.length}
                </Text>
              </View>
              <Text style={[styles.actionBtnText, { color: theme.background }]}>
                Selected 
              </Text>
            </View>

            <View style={styles.actionBtnRight}>
              <Text style={[styles.actionBtnCta, { color: theme.background }]}>Continue</Text>
              <SymbolView
                name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
                size={16}
                tintColor={theme.background}
                weight="semibold"
              />
            </View>
          </Pressable>
        </View>
      </Animated.View>

      <ProductActionSheet
        product={actionProduct}
        onClose={() => setActionProduct(null)}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />

      <CreateProductSheet
        visible={Boolean(editingProduct)}
        product={editingProduct}
        onClose={() => setEditingProduct(null)}
        onUpdated={handleProductUpdated}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  subtitle: {
    fontSize: 13,
  },
  clearText: {
    fontSize: 13,
    fontWeight: '700',
  },
  searchWrap: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  searchInput: {
    height: 46,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
  },
  listContent: {
    paddingHorizontal: Spacing.four,
    paddingBottom: FLOATING_TAB_BAR_HEIGHT + Spacing.five,
    gap: Spacing.two,
  },
  row: {
    gap: Spacing.two,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  errorText: {
    fontSize: 15,
    textAlign: 'center',
  },
  retryBtn: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two,
    borderRadius: 10,
  },
  retryText: {
    fontSize: 14,
    fontWeight: '700',
  },
  empty: {
    paddingVertical: Spacing.six,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 15,
  },
  scrollTopWrap: {
    position: 'absolute',
    right: 20,
  },
  scrollTopBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  scrollTopIcon: {
    fontSize: 20,
    fontWeight: '800',
  },
  actionBarWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  actionBar: {
    width: '100%',
    maxWidth: 420,
    height: 52,
    borderRadius: 20,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.18,
        shadowRadius: 14,
      },
      android: {
        elevation: 6,
      },
      web: {
        boxShadow: '0px 6px 18px rgba(0, 0, 0, 0.18)',
      },
    }),
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingRight: 12,
  },
  clearAllText: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Fonts?.sans,
  },
  actionDivider: {
    width: StyleSheet.hairlineWidth,
    height: 22,
    opacity: 0.28,
    marginRight: 12,
  },
  continueBtn: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionBtnLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  countBadge: {
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '500',
    fontFamily: Fonts?.sans,
  },
  actionBtnRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionBtnCta: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
});

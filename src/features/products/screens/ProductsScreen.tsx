import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/features/auth';
import { deletePosProduct } from '@/features/products/api/products.api';
import { CreateProductSheet } from '@/features/products/components/CreateProductSheet';
import { ProductActionSheet } from '@/features/products/components/ProductActionSheet';
import { ProductCard } from '@/features/products/components/ProductCard';
import { usePosProducts } from '@/features/products/hooks/usePosProducts';
import { FLOATING_TAB_BAR_HEIGHT } from '@/shared/components/FloatingTabBar';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';
import type { PosProduct } from '@/shared/types/product.types';

const SCROLL_TOP_THRESHOLD = 250;

export default function ProductsScreen() {
  const theme = useTheme();
  const { hasPermission } = useAuth();
  const listRef = useRef<FlatList<PosProduct>>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState<PosProduct[]>([]);
  const [actionProduct, setActionProduct] = useState<PosProduct | null>(null);
  const [editingProduct, setEditingProduct] = useState<PosProduct | null>(null);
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

  const toggleSelect = useCallback((product: PosProduct) => {
    if ((Number(product.stock_quantity) || 0) <= 0) return;
    setSelectedProducts((prev) =>
      prev.some((item) => item.id === product.id)
        ? prev.filter((item) => item.id !== product.id)
        : [...prev, product]
    );
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedProducts([]);
  }, []);

  //edit
  const handleEdit = useCallback((product: PosProduct) => {
    setEditingProduct(product);
  }, []);

  const handleProductUpdated = useCallback(
    (updated: PosProduct) => {
      updateProduct(updated);
      setSelectedProducts((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? { ...updated, back_store_quantity: item.back_store_quantity }
            : item
        )
      );
    },
    [updateProduct]
  );
  //end


  //delete
  const handleDelete = useCallback(
    (product: PosProduct) => {
      const confirmDelete = async () => {
        try {
          await deletePosProduct(product.id);
          removeProduct(product.id);
          setSelectedProducts((prev) => prev.filter((item) => item.id !== product.id));
        } catch (err) {
          Alert.alert('Error', err instanceof Error ? err.message : 'Failed to delete product');
        }
      };

      if (Platform.OS === 'web') {
        if (window.confirm(`Delete "${product.name}"?`)) void confirmDelete();
        return;
      }

      Alert.alert('Delete Product', `Are you sure you want to delete "${product.name}"?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void confirmDelete() },
      ]);
    },
    [removeProduct]
  );
  //end

  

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
        style={[styles.scrollTopWrap, scrollTopAnimatedStyle]}>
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
    right: Spacing.four,
    bottom: FLOATING_TAB_BAR_HEIGHT + Spacing.four,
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
});

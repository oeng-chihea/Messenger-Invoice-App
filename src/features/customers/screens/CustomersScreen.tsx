import { useCallback, useEffect, useRef, useState } from 'react';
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
import { CustomerCard } from '@/features/customers/components/CustomerCard';
import { SelectedProductsSheet } from '@/features/customers/components/SelectedProductsSheet';
import { usePosCustomers } from '@/features/customers/hooks/usePosCustomers';
import {
  FLOATING_TAB_BAR_BOX_HEIGHT,
  FLOATING_TAB_BAR_HEIGHT,
} from '@/shared/components/FloatingTabBar';
import { ROUTES } from '@/shared/constants/routes';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useOrderSelection } from '@/shared/context/OrderSelectionContext';
import { useTheme } from '@/shared/hooks/use-theme';
import type { PosCustomer } from '@/shared/types/customer.types';

const SCROLL_TOP_THRESHOLD = 250;
const FLOATING_BUTTON_GAP = 60;
const ACTION_BAR_GAP = 64;

function useFloatingButtonAnimation(visible: boolean) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = visible
      ? withSpring(1, { damping: 16, stiffness: 220 })
      : withTiming(0, { duration: 160 });
  }, [visible, progress]);

  return useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [16, 0], Extrapolation.CLAMP) },
      { scale: interpolate(progress.value, [0, 1], [0.85, 1], Extrapolation.CLAMP) },
    ],
  }));
}

export default function CustomersScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<PosCustomer>>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isSelectedProductsSheetOpen, setIsSelectedProductsSheetOpen] = useState(false);

  const {
    selectedProducts,
    selectedCustomer,
    selectCustomer,
    clearCustomer,
    removeProduct,
    clearProducts,
  } = useOrderSelection();

  const hasSelectedProducts = selectedProducts.length > 0;
  const hasSelection = hasSelectedProducts && Boolean(selectedCustomer);
  const actionBarAnim = useSharedValue(0);

  const handleNavigateSelected = useCallback(() => {
    if (selectedProducts.length === 0 || !selectedCustomer) return;
    router.navigate(ROUTES.TABS.CART);
  }, [selectedProducts.length, selectedCustomer]);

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

  const openSelectedProductsSheet = useCallback(() => {
    if (selectedProducts.length === 0) return;
    setIsSelectedProductsSheetOpen(true);
  }, [selectedProducts.length]);

  const closeSelectedProductsSheet = useCallback(() => {
    setIsSelectedProductsSheetOpen(false);
  }, []);

  const removeSelectedProduct = useCallback(
    (productId: number) => {
      removeProduct(productId);
      if (selectedProducts.length <= 1) {
        setIsSelectedProductsSheetOpen(false);
      }
    },
    [removeProduct, selectedProducts.length]
  );

  const clearSelectedProducts = useCallback(() => {
    setIsSelectedProductsSheetOpen(false);
    clearProducts();
  }, [clearProducts]);

  const {
    customers,
    totalCount,
    hasMore,
    search,
    setSearch,
    loading,
    searching,
    refreshing,
    loadingMore,
    error,
    loadMoreError,
    reload,
    refresh,
    loadMore,
  } = usePosCustomers();

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const shouldShow = event.nativeEvent.contentOffset.y > SCROLL_TOP_THRESHOLD;
    setShowScrollTop((prev) => (prev === shouldShow ? prev : shouldShow));
  }, []);

  const scrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);

  const scrollTopAnimatedStyle = useFloatingButtonAnimation(showScrollTop);
  const selectedProductsAnimatedStyle = useFloatingButtonAnimation(hasSelectedProducts);

  const tabBarTop = Math.max(insets.bottom, 12) + FLOATING_TAB_BAR_BOX_HEIGHT;
  const actionBarBottom = tabBarTop + Spacing.three;
  const selectedProductsBottom = hasSelection
    ? actionBarBottom + ACTION_BAR_GAP
    : tabBarTop + Spacing.three;
  const scrollTopBottom = hasSelectedProducts
    ? selectedProductsBottom + FLOATING_BUTTON_GAP
    : tabBarTop + Spacing.three;

  const renderFooter = useCallback(() => {
    if (loadingMore) {
      return (
        <View style={styles.footer}>
          <ActivityIndicator size="small" color={theme.text} />
          <Text style={[styles.footerText, { color: theme.textSecondary }]}>
            Loading more customers...
          </Text>
        </View>
      );
    }

    if (loadMoreError) {
      return (
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.textSecondary }]}>
            {loadMoreError}
          </Text>
          <Pressable
            onPress={() => void loadMore()}
            style={[styles.footerRetryBtn, { backgroundColor: theme.backgroundElement }]}>
            <Text style={[styles.footerRetryText, { color: theme.text }]}>Retry</Text>
          </Pressable>
        </View>
      );
    }

    if (!hasMore && customers.length > 0) {
      return (
        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: theme.textSecondary }]}>
            All {totalCount} customers loaded
          </Text>
        </View>
      );
    }

    return null;
  }, [customers.length, hasMore, loadMore, loadMoreError, loadingMore, theme, totalCount]);

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Customers</Text>
        <View style={styles.subtitleRow}>
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
            {selectedCustomer           // this part  ? = if and : = else
              ? `Selected: ${selectedCustomer.name}`
              : selectedProducts.length > 0
                ? `Select customer for ${selectedProducts.length} ${
                    selectedProducts.length === 1 ? 'product' : 'products'
                  }`
                : loading
                  ? 'Loading customers...'
                  : `${customers.length} of ${totalCount} customers`}
          </Text>
          {selectedProducts.length > 0 ? (
            <Pressable onPress={clearSelectedProducts} hitSlop={8}>
              <Text style={[styles.clearText, { color: theme.text }]}>· Clear</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.searchWrap}>
        <View style={[styles.searchBox, { backgroundColor: theme.backgroundElement }]}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search by customer name..."
            placeholderTextColor={theme.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            style={[styles.searchInput, { color: theme.text }]}
          />
          {searching ? <ActivityIndicator size="small" color={theme.textSecondary} /> : null}
        </View>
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
          data={customers}
          extraData={selectedCustomer?.psid}
          keyExtractor={(customer) => customer.psid}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          onEndReached={() => void loadMore()}
          onEndReachedThreshold={0.4}
          contentContainerStyle={[
            styles.listContent,
            hasSelection && styles.listContentWithActionBar,
          ]}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.text} />
          }
          renderItem={({ item: customer }) => (
            <CustomerCard
              customer={customer}
              selected={selectedCustomer?.psid === customer.psid}
              onPress={selectCustomer}
            />
          )}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                No customers found
              </Text>
            </View>
          }
        />
      )}

      <Animated.View
        pointerEvents={showScrollTop ? 'auto' : 'none'}
        style={[
          styles.floatingWrap,
          { bottom: scrollTopBottom },
          scrollTopAnimatedStyle,
        ]}>
        <Pressable
          onPress={scrollToTop}
          accessibilityRole="button"
          accessibilityLabel="Scroll to top"
          style={[
            styles.scrollTopBtn,
            { backgroundColor: theme.background, borderColor: theme.text },
          ]}>
          <Text style={[styles.scrollTopIcon, { color: theme.text }]}>↑</Text>
        </Pressable>
      </Animated.View>

      <Animated.View
        pointerEvents={hasSelectedProducts ? 'auto' : 'none'}
        style={[
          styles.floatingWrap,
          { bottom: selectedProductsBottom },
          selectedProductsAnimatedStyle,
        ]}>
        <Pressable
          onPress={openSelectedProductsSheet}
          accessibilityRole="button"
          accessibilityLabel={`View ${selectedProducts.length} selected products`}
          style={[styles.selectedProductsBtn, { backgroundColor: theme.text }]}>
          <SymbolView
            name={{ ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' }}
            size={20}
            tintColor={theme.background}
          />
          <View
            style={[
              styles.selectedCountBadge,
              { backgroundColor: theme.background, borderColor: theme.text },
            ]}>
            <Text style={[styles.selectedCountText, { color: theme.text }]}>
              {selectedProducts.length}
            </Text>
          </View>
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
            onPress={clearCustomer}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Clear selected customer"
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
            accessibilityLabel={`Continue to cart with ${selectedCustomer?.name ?? 'customer'} and ${selectedProducts.length} selected products`}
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
              <Text
                numberOfLines={1}
                style={[styles.actionBtnText, { color: theme.background }]}>
                {selectedCustomer?.name ?? 'Selected'}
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

      <SelectedProductsSheet
        visible={isSelectedProductsSheetOpen}
        selectedProducts={selectedProducts}
        onClose={closeSelectedProductsSheet}
        onRemoveProduct={removeSelectedProduct}
        onClearAll={clearSelectedProducts}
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
  searchBox: {
    height: 46,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
  },
  listContent: {
    paddingHorizontal: Spacing.four,
    paddingBottom: FLOATING_TAB_BAR_HEIGHT + Spacing.five,
    gap: Spacing.two,
  },
  listContentWithActionBar: {
    paddingBottom: FLOATING_TAB_BAR_HEIGHT + Spacing.five + ACTION_BAR_GAP,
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
  footer: {
    paddingVertical: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  footerText: {
    fontSize: 13,
  },
  footerRetryBtn: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 6,
    borderRadius: 8,
  },
  footerRetryText: {
    fontSize: 13,
    fontWeight: '700',
  },
  floatingWrap: {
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
  selectedProductsBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 4,
  },
  selectedCountBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedCountText: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: Fonts?.sans,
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
    flex: 1,
    minWidth: 0,
    marginRight: 8,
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
    flexShrink: 1,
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

import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/features/auth';
import {
  type ActionSheetTab,
  FrontStoreActionSheet,
} from '@/features/front-store/components/FrontStoreActionSheet';
import { FrontStoreItemCard } from '@/features/front-store/components/FrontStoreItemCard';
import {
  type FrontStoreFilter,
  type FrontStoreSort,
  useFrontStoreOverview,
} from '@/features/front-store/hooks/useFrontStoreOverview';
import {
  FLOATING_TAB_BAR_BOX_HEIGHT,
  FLOATING_TAB_BAR_HEIGHT,
} from '@/shared/components/FloatingTabBar';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useDialog } from '@/shared/context/DialogContext';
import { useTheme } from '@/shared/hooks/use-theme';
import type { FrontStoreItem } from '@/shared/types/front-store.types';

const SCROLL_TOP_THRESHOLD = 250;

const SORT_CYCLE: { key: FrontStoreSort; label: string }[] = [
  { key: 'stock-asc', label: 'Lowest' },
  { key: 'stock-desc', label: 'Highest' },
  { key: 'name-asc', label: 'A–Z' },
];

export default function FrontStoreOverviewScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { hasPermission } = useAuth();
  const dialog = useDialog();
  const listRef = useRef<FlatList<FrontStoreItem>>(null);

  const canSendBackStore = hasPermission('front_store') || hasPermission('inventory');
  const canAdjustStock = hasPermission('front_store') || hasPermission('add_product');

  const {
    products,
    totalCount,
    outCount,
    lowCount,
    readyToSendCount,
    search,
    setSearch,
    filter,
    setFilter,
    sortBy,
    setSortBy,
    loading,
    refreshing,
    error,
    reload,
    refresh,
    sendToPos,
    updateLiveStock,
  } = useFrontStoreOverview();

  const [selectedProduct, setSelectedProduct] = useState<FrontStoreItem | null>(null);
  const [sheetTab, setSheetTab] = useState<ActionSheetTab>('send');
  const [submitting, setSubmitting] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const currentSort = SORT_CYCLE.find((s) => s.key === sortBy) ?? SORT_CYCLE[0];

  const handleCycleSort = useCallback(() => {
    const idx = SORT_CYCLE.findIndex((s) => s.key === sortBy);
    const next = SORT_CYCLE[(idx + 1) % SORT_CYCLE.length];
    setSortBy(next.key);
  }, [sortBy, setSortBy]);

  const handleOpenRow = useCallback(
    (product: FrontStoreItem) => {
      const hasBack = product.back_store_quantity > 0 && canSendBackStore;
      setSheetTab(hasBack ? 'send' : 'adjust');
      setSelectedProduct(product);
    },
    [canSendBackStore]
  );

  const handleOpenSend = useCallback((product: FrontStoreItem) => {
    setSheetTab('send');
    setSelectedProduct(product);
  }, []);

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const shouldShow = event.nativeEvent.contentOffset.y > SCROLL_TOP_THRESHOLD;
    setShowScrollTop((prev) => (prev === shouldShow ? prev : shouldShow));
  }, []);

  const scrollToTop = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);

  const handleSendSubmit = useCallback(
    async (product: FrontStoreItem, quantity: number) => {
      setSubmitting(true);
      try {
        const res = await sendToPos(product.id, quantity);
        setSelectedProduct(null);
        dialog.success({
          title: 'Moved to Live POS',
          subtitle: res.message,
          details: [
            { label: 'Product', value: product.name },
            { label: 'Moved', value: `${res.addedQuantity} pcs` },
            { label: 'Back Store Left', value: `${res.remainingQuantity} pcs` },
            { label: 'Live POS Stock', value: `${res.data.stock_quantity} pcs`, emphasis: true },
          ],
        });
      } finally {
        setSubmitting(false);
      }
    },
    [dialog, sendToPos]
  );

  const handleAdjustSubmit = useCallback(
    async (product: FrontStoreItem, stockQuantity: number) => {
      setSubmitting(true);
      try {
        const res = await updateLiveStock(product.id, stockQuantity);
        setSelectedProduct(null);
        dialog.success({
          title: 'Stock Updated',
          subtitle: `"${product.name}" live stock saved.`,
          details: [
            { label: 'Product', value: product.name },
            { label: 'Live POS Stock', value: `${res.data.stock_quantity} pcs`, emphasis: true },
          ],
        });
      } finally {
        setSubmitting(false);
      }
    },
    [dialog, updateLiveStock]
  );

  const filterPills: { key: FrontStoreFilter; label: string; count: number; dot?: string }[] = [
    { key: 'all', label: 'All', count: totalCount },
    { key: 'out', label: 'Out', count: outCount, dot: '#EF4444' },
    { key: 'low', label: 'Low', count: lowCount, dot: '#F59E0B' },
    { key: 'back-store', label: 'Back', count: readyToSendCount, dot: '#10B981' },
  ];

  const scrollTopBottom =
    Math.max(insets.bottom, 12) + FLOATING_TAB_BAR_BOX_HEIGHT + Spacing.three;

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.background }]}>
      {/* Minimal Header + 1-Tap Sort Pill */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.text }]}>Front Store</Text>
        <Pressable
          onPress={handleCycleSort}
          accessibilityRole="button"
          accessibilityLabel={`Sort by ${currentSort.label}`}
          style={({ pressed }) => [
            styles.sortPill,
            {
              backgroundColor: theme.backgroundElement,
              opacity: pressed ? 0.75 : 1,
            },
          ]}>
          <SymbolView
            name={{ ios: 'arrow.up.arrow.down', android: 'swap_vert', web: 'swap_vert' }}
            size={13}
            tintColor={theme.textSecondary}
          />
          <Text style={[styles.sortPillText, { color: theme.text }]}>{currentSort.label}</Text>
        </Pressable>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search products or barcode"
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

      {/* Single-Row Pill Filter Strip */}
      <View style={styles.filterWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterStrip}
          style={styles.filterScroll}>
          {filterPills.map((pill) => {
            const active = filter === pill.key;
            return (
              <Pressable
                key={pill.key}
                onPress={() => setFilter(pill.key)}
                style={[
                  styles.filterPill,
                  { backgroundColor: active ? theme.text : theme.backgroundElement },
                ]}>
                {pill.dot ? <View style={[styles.pillDot, { backgroundColor: pill.dot }]} /> : null}
                <Text
                  style={[
                    styles.filterPillText,
                    { color: active ? theme.background : theme.text },
                  ]}>
                  {pill.label}{' '}
                  <Text style={{ opacity: 0.7 }}>{pill.count}</Text>
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Subtle Column Header */}
      <View
        style={[
          styles.columnHeader,
          { borderColor: theme.backgroundElement },
        ]}>
        <Text style={[styles.columnLabel, { color: theme.textSecondary }]}>Product</Text>
        <Text style={[styles.columnLabel, { color: theme.textSecondary }]}>Live / Back</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.text} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: theme.text }]}>{error}</Text>
          <Pressable onPress={reload} style={[styles.retryBtn, { backgroundColor: theme.text }]}>
            <Text style={[styles.retryText, { color: theme.background }]}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          style={styles.list}
          data={products}
          keyExtractor={(product) => String(product.id)}
          onScroll={handleScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          ItemSeparatorComponent={() => (
            <View style={[styles.separator, { backgroundColor: theme.backgroundElement }]} />
          )}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={theme.text} />
          }
          renderItem={({ item: product }) => (
            <FrontStoreItemCard
              product={product}
              canSendBackStore={canSendBackStore}
              canAdjustStock={canAdjustStock}
              onPressRow={handleOpenRow}
              onPressSend={handleOpenSend}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                No matching products found.
              </Text>
            </View>
          }
        />
      )}

      {showScrollTop ? (
        <Pressable
          onPress={scrollToTop}
          accessibilityLabel="Scroll to top"
          style={[
            styles.scrollTopBtn,
            {
              bottom: scrollTopBottom,
              backgroundColor: theme.background,
              borderColor: theme.text,
            },
          ]}>
          <Text style={[styles.scrollTopIcon, { color: theme.text }]}>↑</Text>
        </Pressable>
      ) : null}

      <FrontStoreActionSheet
        product={selectedProduct}
        initialTab={sheetTab}
        canSendBackStore={canSendBackStore}
        canAdjustStock={canAdjustStock}
        submitting={submitting}
        onClose={() => setSelectedProduct(null)}
        onSendToPos={handleSendSubmit}
        onAdjustLiveStock={handleAdjustSubmit}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: 26, fontWeight: '700', fontFamily: Fonts?.sans },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  sortPillText: { fontSize: 12.5, fontWeight: '600', fontFamily: Fonts?.sans },
  searchWrap: {
    paddingHorizontal: Spacing.four,
    paddingBottom: 10,
  },
  searchInput: {
    height: 44,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    fontSize: 15,
  },
  filterWrap: {
    height: 44,
    marginBottom: 4,
    flexShrink: 0,
    justifyContent: 'center',
  },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filterStrip: {
    paddingHorizontal: Spacing.four,
    gap: 8,
    alignItems: 'center',
  },
  filterPill: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    borderRadius: 999,
  },
  pillDot: { width: 7, height: 7, borderRadius: 4 },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    fontFamily: Fonts?.sans,
  },
  columnHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  columnLabel: { fontSize: 12, fontWeight: '500', fontFamily: Fonts?.sans },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: FLOATING_TAB_BAR_HEIGHT + Spacing.five,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: Spacing.four + 56,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  errorText: { fontSize: 15, textAlign: 'center' },
  retryBtn: { paddingHorizontal: Spacing.four, paddingVertical: Spacing.two, borderRadius: 10 },
  retryText: { fontSize: 14, fontWeight: '700' },
  empty: { paddingVertical: Spacing.six, alignItems: 'center' },
  emptyText: { fontSize: 15 },
  scrollTopBtn: {
    position: 'absolute',
    right: 20,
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
  scrollTopIcon: { fontSize: 20, fontWeight: '800' },
});

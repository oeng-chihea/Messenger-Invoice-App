import { useCallback, useEffect, useRef, useState, useMemo } from 'react';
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
import { deletePosCombo } from '@/features/combos/api/combos.api';
import { ComboActionSheet } from '@/features/combos/components/ComboActionSheet';
import { ComboCard } from '@/features/combos/components/ComboCard';
import { CreateComboSheet } from '@/features/combos/components/CreateComboSheet';
import { usePosCombos } from '@/features/combos/hooks/usePosCombos';
import { FLOATING_TAB_BAR_HEIGHT } from '@/shared/components/FloatingTabBar';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';
import type { PosCombo } from '@/shared/types/combo.types';

const SCROLL_TOP_THRESHOLD = 250;

export default function CombosScreen() {
  const theme = useTheme();
  const { hasPermission } = useAuth();
  const listRef = useRef<FlatList<PosCombo>>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingCombo, setEditingCombo] = useState<PosCombo | null>(null);
  const [actionCombo, setActionCombo] = useState<PosCombo | null>(null);
  const scrollTopAnim = useSharedValue(0);
  const canCreate = hasPermission('add_combo');

  const {
    combos,
    totalCount,
    search,
    setSearch,
    loading,
    refreshing,
    error,
    reload,
    refresh,
    updateCombo,
    removeCombo,
  } = usePosCombos();

  const handleSaved = useCallback(
    (updated?: PosCombo) => {
      if (updated) {
        updateCombo(updated);
        setSelectedCombos((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
      } else {
        void refresh();
      }
    },
    [refresh, updateCombo]
  );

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

  // multiple selection data 
    const [selectedCombos, setSelectedCombos] = useState<PosCombo[]>([]);

  const selectedIds = useMemo(
    () => new Set(selectedCombos.map((item) => item.id)),
    [selectedCombos]
  );

  const toggleSelect = useCallback((combo: PosCombo) => {
    const hasOutOfStock = combo.items.some(
      (item) => (Number(item.stock_quantity) || 0) < item.quantity
    );
    if (hasOutOfStock) return;
    setSelectedCombos((prev) =>
      prev.some((item) => item.id === combo.id)
        ? prev.filter((item) => item.id !== combo.id)
        : [...prev, combo]
    );
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedCombos([]);
  }, []);

//edit
  const handleEdit = useCallback((combo: PosCombo) => {
    setEditingCombo(combo);
    setIsCreateOpen(true);
  }, []);
  //end

  // delete
  const handleDelete = useCallback(
    (combo: PosCombo) => {
      const confirmDelete = async () => {
        try {
          await deletePosCombo(combo.id);
          removeCombo(combo.id);
          setSelectedCombos((prev) => prev.filter((item) => item.id !== combo.id));
        } catch (err) {
          Alert.alert('Error', err instanceof Error ? err.message : 'Failed to delete combo');
        }
      };

      if (Platform.OS === 'web') {
        if (window.confirm(`Delete "${combo.name}"?`)) void confirmDelete();
        return;
      }

      Alert.alert('Delete Combo', `Are you sure you want to delete "${combo.name}"?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void confirmDelete() },
      ]);
    },
    [removeCombo]
  );
  //end 
  
  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.header}>

        <View>
          <Text style={[styles.title, { color: theme.text }]}>Combos</Text>
          <View style={styles.subtitleRow}>
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
              {selectedCombos.length > 0
                ? `${selectedCombos.length} selected`
                : `${combos.length} of ${totalCount} packages`}
            </Text>
            {selectedCombos.length > 0 ? (
              <Pressable onPress={clearSelection} hitSlop={8}>
                <Text style={[styles.clearText, { color: theme.text }]}>· Clear</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {canCreate ? (
          <Pressable
            onPress={() => {
              setEditingCombo(null);
              setIsCreateOpen(true);
            }}
            style={[styles.addBtn, { backgroundColor: theme.text }]}>
            <Text style={[styles.addBtnText, { color: theme.background }]}>+ New</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.searchWrap}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search combos or products..."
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
          data={combos}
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
            <ComboCard
              combo={item}
              selected={selectedIds.has(item.id)}
              onToggle={toggleSelect}
              onMore={canCreate ? setActionCombo : undefined}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                No combos found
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

      <CreateComboSheet
        visible={isCreateOpen}
        initialCombo={editingCombo}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingCombo(null);
        }}
        onSaved={handleSaved}
      />

      <ComboActionSheet
        combo={actionCombo}
        onClose={() => setActionCombo(null)}
        onEdit={handleEdit}
        onDelete={handleDelete}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  addBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  searchWrap: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
   row: {
    gap: Spacing.two,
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

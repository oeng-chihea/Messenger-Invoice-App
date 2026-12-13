import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';
import type { PosCombo } from '@/shared/types/combo.types';

const MAX_PREVIEW_ITEMS = 2;

function formatPrice(value: number) {
  return `${value % 1 === 0 ? value.toFixed(0) : value.toFixed(2)}៛`;
}

function getStockDotColor(stock: number, requiredQty: number) {
  if (stock < requiredQty) return '#DC2626';
  if (stock <= 5) return '#D97706';
  return '#16A34A';
}

interface ComboCardProps {
  combo: PosCombo;
  selected?: boolean;
  onToggle?: (combo: PosCombo) => void;
  onMore?: (combo: PosCombo) => void;
}

export const ComboCard = memo(function ComboCard({
  combo,
  selected = false,
  onToggle,
  onMore,
}: ComboCardProps) {
  const theme = useTheme();

  const totalPrice = combo.items.reduce(
    (sum, item) => sum + (Number(item.price) || 0) * item.quantity,
    0
  );

  const totalUnits = combo.items.reduce((sum, item) => sum + item.quantity, 0);
  const hasOutOfStock = combo.items.some(
    (item) => (Number(item.stock_quantity) || 0) < item.quantity
  );

  const previewItems = combo.items.slice(0, MAX_PREVIEW_ITEMS);
  const extraCount = combo.items.length - previewItems.length;

  return (
    <Pressable
      onPress={hasOutOfStock ? undefined : () => onToggle?.(combo)}
      style={[
        styles.card,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: selected && !hasOutOfStock ? theme.text : 'transparent',
          opacity: hasOutOfStock ? 0.55 : 1,
        },
      ]}>
      {onMore ? (
        <Pressable
          accessibilityLabel={`More actions for ${combo.name}`}
          hitSlop={8}
          onPress={(e) => {
            e.stopPropagation();
            onMore(combo);
          }}
          style={[styles.moreBtn, { backgroundColor: theme.background }]}>
          <SymbolView
            name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }}
            size={16}
            tintColor={theme.text}
          />
        </Pressable>
      ) : null}

      {selected && !hasOutOfStock ? (
        <View style={[styles.checkBadge, { backgroundColor: theme.text }]}>
          <Text style={[styles.checkText, { color: theme.background }]}>✓</Text>
        </View>
      ) : null}

      <View style={[styles.iconBox, { backgroundColor: theme.background }]}>
        <SymbolView
          name={{ ios: 'gift.fill', android: 'redeem', web: 'redeem' }}
          size={24}
          tintColor={theme.text}
        />
      </View>

      <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
        {combo.name}
      </Text>

      {combo.name_kh ? (
        <Text style={[styles.nameKh, { color: theme.textSecondary }]} numberOfLines={1}>
          {combo.name_kh}
        </Text>
      ) : null}

      <View style={[styles.itemsBox, { backgroundColor: theme.background }]}>
        {previewItems.map((item, idx) => {
          const stock = Number(item.stock_quantity) || 0;
          return (
            <View key={`${item.product_id}-${idx}`} style={styles.itemRow}>
              <View
                style={[styles.stockDot, { backgroundColor: getStockDotColor(stock, item.quantity) }]}
              />
              <Text style={[styles.itemText, { color: theme.text }]} numberOfLines={1}>
                <Text style={styles.itemQty}>{item.quantity}× </Text>
                {item.product_name ?? `Product #${item.product_id}`}
              </Text>
            </View>
          );
        })}
        {extraCount > 0 ? (
          <Text style={[styles.moreText, { color: theme.textSecondary }]}>
            +{extraCount} more
          </Text>
        ) : null}
      </View>

      <Text style={[styles.totalPrice, { color: theme.text }]}>{formatPrice(totalPrice)}</Text>

      <View
        style={[
          styles.statusPill,
          hasOutOfStock ? styles.statusPillWarn : styles.statusPillReady,
        ]}>
        <Text
          style={[
            styles.statusText,
            hasOutOfStock ? styles.statusTextWarn : styles.statusTextReady,
          ]}>
          {totalUnits} pcs · {hasOutOfStock ? 'Check stock' : 'Ready'}
        </Text>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 2,
    padding: Spacing.three,
    alignItems: 'center',
    gap: 6,
    position: 'relative',
  },
  moreBtn: {
    position: 'absolute',
    top: 8,
    left: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  checkText: {
    fontSize: 12,
    fontWeight: '800',
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  name: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  nameKh: {
    fontSize: 12,
    textAlign: 'center',
  },
  itemsBox: {
    width: '100%',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 4,
    marginTop: 2,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stockDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  itemText: {
    flex: 1,
    fontSize: 11,
  },
  itemQty: {
    fontWeight: '800',
  },
  moreText: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  totalPrice: {
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusPillReady: {
    backgroundColor: '#DCFCE7',
  },
  statusPillWarn: {
    backgroundColor: 'rgba(220, 38, 38, 0.12)',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTextReady: {
    color: '#166534',
  },
  statusTextWarn: {
    color: '#DC2626',
  },
});

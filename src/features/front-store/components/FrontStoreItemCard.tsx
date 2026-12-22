import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useColorScheme } from '@/shared/hooks/use-color-scheme';
import { useTheme } from '@/shared/hooks/use-theme';
import type { FrontStoreItem } from '@/shared/types/front-store.types';

function formatPrice(value: string | number) {
  const n = Number(value) || 0;
  return `${Math.round(n).toLocaleString()}៛`;
}

interface FrontStoreItemCardProps {
  product: FrontStoreItem;
  canSendBackStore: boolean;
  canAdjustStock: boolean;
  onPressRow: (product: FrontStoreItem) => void;
  onPressSend: (product: FrontStoreItem) => void;
}

export const FrontStoreItemCard = memo(function FrontStoreItemCard({
  product,
  canSendBackStore,
  canAdjustStock,
  onPressRow,
  onPressSend,
}: FrontStoreItemCardProps) {
  const theme = useTheme();
  const isDark = useColorScheme() === 'dark';

  const liveStock = Number(product.stock_quantity) || 0;
  const backStoreQty = Number(product.back_store_quantity) || 0;
  const isOut = liveStock <= 0;
  const isLow = liveStock > 0 && liveStock <= 5;
  const interactive = canAdjustStock || (backStoreQty > 0 && canSendBackStore);

  const stockColor = isOut ? '#EF4444' : isLow ? '#F59E0B' : theme.text;
  const dotColor = isOut ? '#EF4444' : isLow ? '#F59E0B' : null;
  const subtitle = [product.name_kh, formatPrice(product.price)].filter(Boolean).join(' · ');

  return (
    <Pressable
      disabled={!interactive}
      onPress={() => onPressRow(product)}
      accessibilityRole={interactive ? 'button' : undefined}
      accessibilityLabel={`${product.name}, ${liveStock} live stock${backStoreQty > 0 ? `, ${backStoreQty} in back store` : ''}`}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? theme.backgroundElement : theme.background },
      ]}>
      {/* Left: Thumbnail + subtle corner status dot */}
      <View style={styles.thumbContainer}>
        <View style={[styles.thumbBox, { backgroundColor: theme.backgroundElement }]}>
          {product.image_url ? (
            <Image
              source={{ uri: product.image_url }}
              style={styles.thumbImage}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
          ) : (
            <SymbolView
              name={{ ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' }}
              size={20}
              tintColor={theme.textSecondary}
            />
          )}
        </View>
        {dotColor ? (
          <View
            style={[
              styles.statusDot,
              { backgroundColor: dotColor, borderColor: theme.background },
            ]}
          />
        ) : null}
      </View>

      {/* Middle: Name + Khmer / Price */}
      <View style={styles.infoCol}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
          {product.name}
        </Text>
        <Text style={[styles.meta, { color: theme.textSecondary }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>

      {/* Right: Stock count + 1-tap Back Store pill */}
      <View style={styles.rightCol}>
        <View style={styles.stockLine}>
          <Text style={[styles.stockNum, { color: stockColor }]}>{liveStock}</Text>
          <Text style={[styles.stockUnit, { color: theme.textSecondary }]}>pcs</Text>
        </View>

        {backStoreQty > 0 ? (
          canSendBackStore ? (
            <Pressable
              hitSlop={6}
              onPress={(e) => {
                e.stopPropagation();
                onPressSend(product);
              }}
              style={({ pressed }) => [
                styles.backPill,
                {
                  backgroundColor: isDark ? 'rgba(16,185,129,0.20)' : 'rgba(16,185,129,0.14)',
                  opacity: pressed ? 0.7 : 1,
                },
              ]}>
              <Text style={[styles.backPillText, { color: isDark ? '#34D399' : '#059669' }]}>
                +{backStoreQty} back →
              </Text>
            </Pressable>
          ) : (
            <Text style={[styles.hintText, { color: theme.textSecondary }]}>
              +{backStoreQty} back
            </Text>
          )
        ) : canAdjustStock ? (
          <Text style={[styles.hintText, { color: theme.textSecondary }]}>Tap to edit</Text>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: 12,
    gap: 12,
  },
  thumbContainer: {
    position: 'relative',
  },
  thumbBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  statusDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
  infoCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  name: {
    fontSize: 14.5,
    fontWeight: '600',
    fontFamily: Fonts?.sans,
  },
  meta: {
    fontSize: 12,
    fontFamily: Fonts?.sans,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 4,
    flexShrink: 0,
  },
  stockLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  stockNum: {
    fontSize: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    fontFamily: Fonts?.sans,
  },
  stockUnit: {
    fontSize: 11.5,
    fontFamily: Fonts?.sans,
  },
  backPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  backPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  hintText: {
    fontSize: 11,
    opacity: 0.65,
    fontFamily: Fonts?.sans,
  },
});

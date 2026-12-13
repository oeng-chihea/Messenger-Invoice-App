import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';
import type { PosProduct } from '@/shared/types/product.types';

function formatPrice(value: string | number) {
  const n = Number(value) || 0;
  return `${n % 1 === 0 ? n.toFixed(0) : n.toFixed(2)}៛`;
}

function getStockBadge(stock: number) {
  if (stock <= 0) return { label: 'Out', bg: '#B91C1C', fg: '#FFFFFF' };
  if (stock <= 5) return { label: 'Low', bg: '#111111', fg: '#FFFFFF' };
  return { label: 'In stock', bg: '#DCFCE7', fg: '#166534' };
}

interface ProductCardProps {
  product: PosProduct;
  selected?: boolean;
  onToggle?: (product: PosProduct) => void;
  onMore?: (product: PosProduct) => void;
}

export const ProductCard = memo(function ProductCard({
  product,
  selected = false,
  onToggle,
  onMore,
}: ProductCardProps) {
  const theme = useTheme();

  const stock = Number(product.stock_quantity) || 0;
  const isOutOfStock = stock <= 0;
  const backStore = Number(product.back_store_quantity) || 0;
  const discount = Number(product.discount_percent) || 0;
  const price = Number(product.price) || 0;
  const effectivePrice = discount > 0 ? price * (1 - discount / 100) : price;
  const status = getStockBadge(stock);

  return (
    <Pressable
      onPress={isOutOfStock ? undefined : () => onToggle?.(product)}
      style={[
        styles.card,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: selected && !isOutOfStock ? theme.text : 'transparent',
          opacity: isOutOfStock ? 0.55 : 1,
        },
      ]}>
      {onMore ? (
        <Pressable
          accessibilityLabel={`More actions for ${product.name}`}
          hitSlop={8}
          onPress={(e) => {
            e.stopPropagation();
            onMore(product);
          }}
          style={[styles.moreBtn, { backgroundColor: theme.background }]}>
          <SymbolView
            name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }}
            size={16}
            tintColor={theme.text}
          />
        </Pressable>
      ) : null}

      {selected && !isOutOfStock ? (
        <View style={[styles.checkBadge, { backgroundColor: theme.text }]}>
          <Text style={[styles.checkText, { color: theme.background }]}>✓</Text>
        </View>
      ) : null}
      <View style={[styles.imageWrap, { backgroundColor: theme.background }]}>
        {product.image_url ? (
          <Image
            source={{ uri: product.image_url }}
            style={styles.image}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        ) : (
          <Text style={styles.placeholder}>📦</Text>
        )}
      </View>

      <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
        {product.name}
      </Text>

      {product.name_kh ? (
        <Text style={[styles.nameKh, { color: theme.textSecondary }]} numberOfLines={1}>
          {product.name_kh}
        </Text>
      ) : null}

      {product.barcode ? (
        <Text style={styles.barcode} numberOfLines={1}>
          {product.barcode}
        </Text>
      ) : null}

      <View style={styles.priceWrap}>
        {discount > 0 ? (
          <>
            <Text style={styles.originalPrice}>{formatPrice(price)}</Text>
            <Text style={styles.discountedPrice}>{formatPrice(effectivePrice)}</Text>
          </>
        ) : (
          <Text style={[styles.price, { color: theme.text }]}>{formatPrice(price)}</Text>
        )}
      </View>

      <View style={styles.stockRow}>
        <View style={[styles.pill, { backgroundColor: status.bg }]}>
          <Text style={[styles.pillText, { color: status.fg }]}>
            Live: {stock} · {status.label}
          </Text>
        </View>
        {backStore > 0 ? (
          <View style={[styles.pill, styles.backStorePill]}>
            <Text style={styles.backStoreText}>Back: {backStore}</Text>
          </View>
        ) : null}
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
  imageWrap: {
    width: 72,
    height: 72,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    fontSize: 32,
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
  barcode: {
    fontSize: 10,
    fontWeight: '600',
    color: '#15803D',
    backgroundColor: '#F0FDF4',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  priceWrap: {
    alignItems: 'center',
    marginTop: 2,
  },
  price: {
    fontSize: 16,
    fontWeight: '800',
  },
  originalPrice: {
    fontSize: 11,
    color: '#9CA3AF',
    textDecorationLine: 'line-through',
  },
  discountedPrice: {
    fontSize: 16,
    fontWeight: '800',
    color: '#16A34A',
  },
  stockRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 4,
    marginTop: 4,
  },
  pill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  backStorePill: {
    backgroundColor: '#0F172A',
  },
  backStoreText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});

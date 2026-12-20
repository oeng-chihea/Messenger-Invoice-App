import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { sendOrderToMessenger } from '@/features/cart/api/orders.api';
import { SendOrderModal } from '@/features/cart/components/SendOrderModal';
import { FLOATING_TAB_BAR_HEIGHT } from '@/shared/components/FloatingTabBar';
import { ROUTES } from '@/shared/constants/routes';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useDialog } from '@/shared/context/DialogContext';
import { useOrderSelection } from '@/shared/context/OrderSelectionContext';
import { useColorScheme } from '@/shared/hooks/use-color-scheme';
import { useTheme } from '@/shared/hooks/use-theme';

function formatPrice(value: string | number): string {
  const n = Number(value) || 0;
  return `${Math.round(n).toLocaleString()}៛`;
}

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned || cleaned.toLowerCase() === 'unknown user') return '';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export default function CartScreen() {
  const theme = useTheme();
  const isDark = useColorScheme() === 'dark';
  const {
    selectedCustomer,
    selectedProducts,
    quantities,
    removeProduct,
    clearProducts,
    clearCustomer,
  } = useOrderSelection();
  const dialog = useDialog();
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const { subtotal, savings, total } = useMemo(() => {
    let rawSubtotal = 0;
    let finalTotal = 0;
    for (const product of selectedProducts) {
      const price = Number(product.price) || 0;
      const discount = Number(product.discount_percent) || 0;
      rawSubtotal += price;
      finalTotal += discount > 0 ? price * (1 - discount / 100) : price;
    }
    return {
      subtotal: rawSubtotal,
      savings: rawSubtotal - finalTotal,
      total: finalTotal,
    };
  }, [selectedProducts]);

  const hasAny = Boolean(selectedCustomer) || selectedProducts.length > 0;
  const customerInitials = selectedCustomer ? getInitials(selectedCustomer.name) : '';
  const discountBg = isDark ? '#14532D' : '#DCFCE7';
  const discountFg = isDark ? '#86EFAC' : '#166534';

  const handleClearAll = () => {
    clearCustomer();
    clearProducts();
  };

  const handleOpenSend = useCallback(() => {
    if (selectedProducts.length === 0) return;
    if (!selectedCustomer) {
      router.navigate(ROUTES.TABS.CUSTOMERS);
      return;
    }
    setSendError(null);
    setIsSendModalOpen(true);
  }, [selectedCustomer, selectedProducts.length]);

  const handleCloseSend = useCallback(() => {
    if (sending) return;
    setSendError(null);
    setIsSendModalOpen(false);
  }, [sending]);

  const handleConfirmSend = useCallback(
    async ({ isPaid, phone, location }: { isPaid: boolean; phone: string; location: string }) => {
      if (!selectedCustomer || selectedProducts.length === 0 || sending) return;

      setSending(true);
      setSendError(null);
      try {
        const result = await sendOrderToMessenger({
          psid: selectedCustomer.psid,
          phone,
          location,
          is_paid: isPaid,
          items: selectedProducts.map((product) => ({
            id: product.id,
            quantity: quantities[product.id] ?? 1,
          })),
        });

        setIsSendModalOpen(false);
        clearCustomer();
        clearProducts();

        const paidBg = isDark ? '#14532D' : '#DCFCE7';
        const paidFg = isDark ? '#86EFAC' : '#166534';
        const unpaidBg = isDark ? '#451A03' : '#FEF3C7';
        const unpaidFg = isDark ? '#FCD34D' : '#92400E';

        dialog.success({
          title: 'Order Sent!',
          subtitle: `Delivered to ${result.data.customer.name}`,
          details: [
            {
              label: 'Payment',
              value: result.data.paymentLabel,
              badge: {
                bg: result.data.isPaid ? paidBg : unpaidBg,
                fg: result.data.isPaid ? paidFg : unpaidFg,
              },
            },
            { label: 'Phone', value: result.data.phone },
            { label: 'Location', value: result.data.location, numberOfLines: 2 },
            { label: 'Total', value: formatPrice(result.data.totalAmount), emphasis: true },
          ],
        });
      } catch (err) {
        setSendError(err instanceof Error ? err.message : 'Failed to send order to Messenger');
      } finally {
        setSending(false);
      }
    },
    [
      clearCustomer,
      clearProducts,
      dialog,
      isDark,
      quantities,
      selectedCustomer,
      selectedProducts,
      sending,
    ]
  );

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={[styles.title, { color: theme.text }]}>Cart</Text>
          <View style={[styles.countPill, { backgroundColor: theme.backgroundElement }]}>
            <Text style={[styles.countPillText, { color: theme.textSecondary }]}>
              {selectedProducts.length} {selectedProducts.length === 1 ? 'item' : 'items'}
            </Text>
          </View>
        </View>
        {hasAny ? (
          <Pressable onPress={handleClearAll} hitSlop={8}>
            <Text style={[styles.clearAllText, { color: theme.textSecondary }]}>Clear all</Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={selectedProducts}
        keyExtractor={(product) => String(product.id)}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View style={styles.listHeaderWrap}>
            {selectedCustomer ? (
              <View style={[styles.customerCard, { backgroundColor: theme.backgroundElement }]}>
                <View style={styles.customerLeft}>
                  <View style={[styles.avatar, { backgroundColor: theme.background }]}>
                    {customerInitials ? (
                      <Text style={[styles.avatarText, { color: theme.text }]}>
                        {customerInitials}
                      </Text>
                    ) : (
                      <SymbolView
                        name={{ ios: 'person.fill', android: 'person', web: 'person' }}
                        size={18}
                        tintColor={theme.textSecondary}
                      />
                    )}
                  </View>
                  <View style={styles.customerInfo}>
                    <Text style={[styles.customerLabel, { color: theme.textSecondary }]}>
                      Customer
                    </Text>
                    <Text style={[styles.customerName, { color: theme.text }]} numberOfLines={1}>
                      {selectedCustomer.name}
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={clearCustomer}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Clear selected customer"
                  style={[styles.removeBtn, { backgroundColor: theme.background }]}>
                  <SymbolView
                    name={{ ios: 'xmark', android: 'close', web: 'close' }}
                    size={12}
                    tintColor={theme.textSecondary}
                    weight="bold"
                  />
                </Pressable>
              </View>
            ) : (
              <View
                style={[
                  styles.emptyCustomerCard,
                  {
                    borderColor: theme.backgroundSelected,
                    backgroundColor: theme.background,
                  },
                ]}>
                <View style={styles.customerLeft}>
                  <View style={[styles.avatar, { backgroundColor: theme.backgroundElement }]}>
                    <SymbolView
                      name={{ ios: 'person', android: 'person', web: 'person' }}
                      size={18}
                      tintColor={theme.textSecondary}
                    />
                  </View>
                  <View style={styles.customerInfo}>
                    <Text style={[styles.emptyCustomerTitle, { color: theme.text }]}>
                      No customer selected
                    </Text>
                    <Text style={[styles.customerLabel, { color: theme.textSecondary }]}>
                      Pick a recipient
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => router.navigate(ROUTES.TABS.CUSTOMERS)}
                  style={[styles.actionPill, { backgroundColor: theme.text }]}>
                  <Text style={[styles.actionPillText, { color: theme.background }]}>Select</Text>
                </Pressable>
              </View>
            )}

            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>ITEMS</Text>
              {selectedProducts.length > 0 ? (
                <Pressable onPress={clearProducts} hitSlop={8}>
                  <Text style={[styles.clearText, { color: theme.text }]}>Clear</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        }
        renderItem={({ item: product }) => {
          const price = Number(product.price) || 0;
          const discount = Number(product.discount_percent) || 0;
          const finalPrice = discount > 0 ? price * (1 - discount / 100) : price;

          return (
            <View style={[styles.productCard, { backgroundColor: theme.backgroundElement }]}>
              <View style={[styles.thumb, { backgroundColor: theme.background }]}>
                {product.image_url ? (
                  <Image
                    source={{ uri: product.image_url }}
                    style={styles.thumbImage}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                  />
                ) : (
                  <Text style={styles.thumbPlaceholder}>📦</Text>
                )}
              </View>

              <View style={styles.productInfo}>
                <Text style={[styles.productName, { color: theme.text }]} numberOfLines={1}>
                  {product.name}
                </Text>
                {product.name_kh ? (
                  <Text
                    style={[styles.productNameKh, { color: theme.textSecondary }]}
                    numberOfLines={1}>
                    {product.name_kh}
                  </Text>
                ) : null}
                <View style={styles.priceRow}>
                  <Text style={[styles.priceText, { color: theme.text }]}>
                    {formatPrice(finalPrice)}
                  </Text>
                  {discount > 0 ? (
                    <>
                      <Text style={[styles.originalPrice, { color: theme.textSecondary }]}>
                        {formatPrice(price)}
                      </Text>
                      <View style={[styles.discountPill, { backgroundColor: discountBg }]}>
                        <Text style={[styles.discountPillText, { color: discountFg }]}>
                          -{discount}%
                        </Text>
                      </View>
                    </>
                  ) : null}
                </View>
              </View>

              <Pressable
                onPress={() => removeProduct(product.id)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${product.name}`}
                style={[styles.removeBtn, { backgroundColor: theme.background }]}>
                <SymbolView
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  size={12}
                  tintColor={theme.textSecondary}
                  weight="bold"
                />
              </Pressable>
            </View>
          );
        }}
        ListEmptyComponent={
          <View
            style={[
              styles.emptyProductsCard,
              {
                borderColor: theme.backgroundSelected,
                backgroundColor: theme.background,
              },
            ]}>
            <View style={[styles.emptyIconWrap, { backgroundColor: theme.backgroundElement }]}>
              <SymbolView
                name={{ ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }}
                size={24}
                tintColor={theme.textSecondary}
              />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>Your cart is empty</Text>
            <Text style={[styles.emptySubtitle, { color: theme.textSecondary }]}>
              Select products from the Products tab
            </Text>
            <Pressable
              onPress={() => router.navigate(ROUTES.TABS.PRODUCTS)}
              style={[styles.browseBtn, { backgroundColor: theme.text }]}>
              <Text style={[styles.browseBtnText, { color: theme.background }]}>
                Browse Products
              </Text>
            </Pressable>
          </View>
        }
        ListFooterComponent={
          selectedProducts.length > 0 ? (
            <View style={styles.footerWrap}>
              <View
                style={[
                  styles.summaryCard,
                  {
                    borderColor: theme.backgroundSelected,
                    backgroundColor: theme.background,
                  },
                ]}>
                <View style={styles.summaryRow}>
                  <Text style={[styles.summaryLabel, { color: theme.textSecondary }]}>
                    Subtotal ({selectedProducts.length}{' '}
                    {selectedProducts.length === 1 ? 'item' : 'items'})
                  </Text>
                  <Text style={[styles.summaryValue, { color: theme.textSecondary }]}>
                    {formatPrice(subtotal)}
                  </Text>
                </View>
                {savings > 0 ? (
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryLabel, { color: discountFg }]}>Discount</Text>
                    <Text style={[styles.summaryValue, { color: discountFg }]}>
                      -{formatPrice(savings)}
                    </Text>
                  </View>
                ) : null}
                <View
                  style={[styles.summaryDivider, { backgroundColor: theme.backgroundSelected }]}
                />
                <View style={styles.summaryRow}>
                  <Text style={[styles.totalLabel, { color: theme.text }]}>Total</Text>
                  <Text style={[styles.totalValue, { color: theme.text }]}>
                    {formatPrice(total)}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={handleOpenSend}
                accessibilityRole="button"
                accessibilityLabel={
                  selectedCustomer ? 'Send order to Messenger' : 'Select customer to send order'
                }
                style={({ pressed }) => [
                  styles.sendBtn,
                  { backgroundColor: theme.text, opacity: pressed ? 0.8 : 1 },
                ]}>
                <SymbolView
                  name={
                    selectedCustomer
                      ? { ios: 'paperplane.fill', android: 'send', web: 'send' }
                      : { ios: 'person.crop.circle.badge.plus', android: 'person_add', web: 'person_add' }
                  }
                  size={18}
                  tintColor={theme.background}
                  weight="semibold"
                />
                <Text style={[styles.sendBtnText, { color: theme.background }]}>
                  {selectedCustomer ? 'Send to Messenger' : 'Select Customer to Send'}
                </Text>
              </Pressable>
            </View>
          ) : undefined
        }
      />

      <SendOrderModal
        visible={isSendModalOpen}
        customerName={selectedCustomer?.name ?? ''}
        submitting={sending}
        submitError={sendError}
        onClearSubmitError={() => setSendError(null)}
        onClose={handleCloseSend}
        onConfirm={(payload) => void handleConfirmSend(payload)}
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
    paddingBottom: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Fonts?.sans,
  },
  clearAllText: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Fonts?.sans,
  },
  listContent: {
    paddingHorizontal: Spacing.four,
    paddingBottom: FLOATING_TAB_BAR_HEIGHT + Spacing.five,
    gap: Spacing.two,
  },
  listHeaderWrap: {
    gap: Spacing.four,
    marginBottom: Spacing.one,
  },
  customerCard: {
    borderRadius: 18,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  emptyCustomerCard: {
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  customerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  customerInfo: {
    flex: 1,
    gap: 2,
  },
  customerLabel: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: Fonts?.sans,
  },
  customerName: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  emptyCustomerTitle: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: Fonts?.sans,
  },
  actionPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.6,
    fontFamily: Fonts?.sans,
  },
  clearText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  productCard: {
    borderRadius: 18,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 52,
    height: 52,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbPlaceholder: {
    fontSize: 22,
  },
  productInfo: {
    flex: 1,
    gap: 2,
  },
  productName: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  productNameKh: {
    fontSize: 12,
    fontFamily: Fonts?.sans,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  priceText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  originalPrice: {
    fontSize: 12,
    textDecorationLine: 'line-through',
    fontFamily: Fonts?.sans,
  },
  discountPill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  discountPillText: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  removeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyProductsCard: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.five,
    alignItems: 'center',
    gap: 6,
  },
  emptyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    fontFamily: Fonts?.sans,
  },
  browseBtn: {
    marginTop: Spacing.two,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  browseBtnText: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  footerWrap: {
    marginTop: Spacing.three,
    gap: Spacing.three,
  },
  summaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: Spacing.three,
    gap: 8,
  },
  sendBtn: {
    height: 52,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sendBtnText: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: '500',
    fontFamily: Fonts?.sans,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Fonts?.sans,
  },
  summaryDivider: {
    height: 1,
    marginVertical: 2,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  totalValue: {
    fontSize: 17,
    fontWeight: '800',
    fontFamily: Fonts?.sans,
  },
});

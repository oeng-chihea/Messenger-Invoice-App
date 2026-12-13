import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createPosCombo, editPosCombo } from '@/features/combos/api/combos.api';
import { fetchPosProducts } from '@/features/products/api/products.api';
import { Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';
import type { PosCombo } from '@/shared/types/combo.types';
import type { PosProduct } from '@/shared/types/product.types';

interface CreateComboSheetProps {
  visible: boolean;
  initialCombo?: PosCombo | null;
  onClose: () => void;
  onSaved: (updated?: PosCombo) => void;
}

function formatPrice(value: string | number) {
  const n = Number(value) || 0;
  return `${n % 1 === 0 ? n.toFixed(0) : n.toFixed(2)}៛`;
}

export function CreateComboSheet({
  visible,
  initialCombo = null,
  onClose,
  onSaved,
}: CreateComboSheetProps) {
  const isEditing = Boolean(initialCombo);
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  const [step, setStep] = useState<'form' | 'picker'>('form');
  const [name, setName] = useState('');
  const [nameKh, setNameKh] = useState('');
  const [selectedMap, setSelectedMap] = useState<Record<number, number>>({});
  const [qtyDrafts, setQtyDrafts] = useState<Record<number, string>>({});
  const [products, setProducts] = useState<PosProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(0);

  const loadProducts = useCallback(async () => {
    setLoadingProducts(true);
    setProductsError(null);
    try {
      const res = await fetchPosProducts();
      setProducts(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setProductsError(err instanceof Error ? err.message : 'Unable to load products');
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    setStep('form');
    setPickerSearch('');
    setQtyDrafts({});
    setError(null);
    if (initialCombo) {
      setName(initialCombo.name);
      setNameKh(initialCombo.name_kh ?? '');
      const nextMap: Record<number, number> = {};
      for (const item of initialCombo.items) {
        nextMap[item.product_id] = item.quantity;
      }
      setSelectedMap(nextMap);
    } else {
      setName('');
      setNameKh('');
      setSelectedMap({});
    }
    void loadProducts();
  }, [visible, initialCombo, loadProducts]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setAndroidKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setAndroidKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const resetForm = () => {
    setStep('form');
    setName('');
    setNameKh('');
    setSelectedMap({});
    setQtyDrafts({});
    setPickerSearch('');
    setError(null);
  };

  const handleClose = () => {
    if (submitting) return;
    resetForm();
    onClose();
  };

  const setItemQty = useCallback((productId: number, nextQty: number, maxStock: number) => {
    const safeMax = Math.max(0, Math.trunc(maxStock));
    setQtyDrafts((prev) => {
      if (!(productId in prev)) return prev;
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });
    setSelectedMap((prev) => {
      const copy = { ...prev };
      const clamped = Math.min(nextQty, safeMax);
      if (clamped <= 0) delete copy[productId];
      else copy[productId] = clamped;
      return copy;
    });
  }, []);

  const clearSelectedProducts = useCallback(() => {
    setSelectedMap({});
    setQtyDrafts({});
  }, []);

  const handleQtyInputChange = useCallback(
    (productId: number, text: string, maxStock: number) => {
      const digits = text.replace(/\D/g, '');
      if (digits === '') {
        setQtyDrafts((prev) => ({ ...prev, [productId]: '' }));
        return;
      }

      const safeMax = Math.max(0, Math.trunc(maxStock));
      const parsed = Number.parseInt(digits, 10);
      if (parsed === 0) {
        setQtyDrafts((prev) => ({ ...prev, [productId]: '0' }));
        return;
      }

      const clamped = Math.min(parsed, safeMax);
      setQtyDrafts((prev) => {
        if (!(productId in prev)) return prev;
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      });
      setSelectedMap((prev) => {
        const copy = { ...prev };
        if (clamped <= 0) delete copy[productId];
        else copy[productId] = clamped;
        return copy;
      });
    },
    []
  );

  const handleQtyInputBlur = useCallback((productId: number) => {
    setQtyDrafts((prev) => {
      if (!(productId in prev)) return prev;
      const draft = prev[productId];
      const copy = { ...prev };
      delete copy[productId];
      if (draft === '0') {
        setSelectedMap((mapPrev) => {
          const mapCopy = { ...mapPrev };
          delete mapCopy[productId];
          return mapCopy;
        });
      }
      return copy;
    });
  }, []);

  const selectedItems = useMemo(() => {
    return Object.entries(selectedMap)
      .map(([id, quantity]) => {
        const product = products.find((p) => p.id === Number(id));
        return product ? { product, quantity } : null;
      })
      .filter((entry): entry is { product: PosProduct; quantity: number } => entry !== null);
  }, [selectedMap, products]);

  const estimatedTotal = useMemo(
    () =>
      selectedItems.reduce(
        (sum, entry) => sum + (Number(entry.product.price) || 0) * entry.quantity,
        0
      ),
    [selectedItems]
  );

  const filteredProducts = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.name_kh ?? '').toLowerCase().includes(q) ||
        (p.barcode ?? '').toLowerCase().includes(q)
    );
  }, [products, pickerSearch]);

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    const items = selectedItems.map(({ product, quantity }) => ({
      product_id: product.id,
      quantity,
    }));

    if (!trimmedName) {
      setError('Combo name is required.');
      return;
    }
    if (items.length === 0) {
      setError('Please add at least one product.');
      return;
    }

    const overStockItem = selectedItems.find(
      ({ product, quantity }) => quantity > (Number(product.stock_quantity) || 0)
    );
    if (overStockItem) {
      const max = Number(overStockItem.product.stock_quantity) || 0;
      setError(`"${overStockItem.product.name}" only has ${max} in stock.`);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (initialCombo) {
        const res = await editPosCombo(initialCombo.id, {
          name: trimmedName,
          name_kh: nameKh.trim(),
          items,
        });
        resetForm();
        onSaved(res.data);
        onClose();
      } else {
        await createPosCombo({
          name: trimmedName,
          name_kh: nameKh.trim(),
          items,
        });
        resetForm();
        onSaved();
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : initialCombo
            ? 'Failed to update combo'
            : 'Failed to create combo'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = [
    styles.input,
    { backgroundColor: theme.background, color: theme.text },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => (step === 'picker' ? setStep('form') : handleClose())}>
      <View style={styles.overlay}>
        <Pressable
          style={styles.backdrop}
          onPress={() => (step === 'picker' ? setStep('form') : handleClose())}
        />

        <View
          style={[
            styles.sheet,
            step === 'picker' && styles.pickerSheet,
            {
              backgroundColor: theme.background,
              paddingBottom: Math.max(insets.bottom, Spacing.four),
            },
          ]}>
          <View style={styles.handle} />

          {step === 'form' ? (
            <>
              <View style={styles.headerRow}>
                <Text style={[styles.title, { color: theme.text }]}>
                  {isEditing ? 'Edit Combo Package' : 'New Combo Package'}
                </Text>
                <Pressable
                  onPress={handleClose}
                  hitSlop={8}
                  style={[styles.closeBtn, { backgroundColor: theme.backgroundElement }]}>
                  <Text style={[styles.closeBtnText, { color: theme.textSecondary }]}>×</Text>
                </Pressable>
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                automaticallyAdjustKeyboardInsets
                contentContainerStyle={[
                  styles.form,
                  androidKeyboardHeight > 0 && { paddingBottom: androidKeyboardHeight },
                ]}>
                <View style={styles.field}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>Combo Name *</Text>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="e.g. Weekly Bundle"
                    placeholderTextColor="#9CA3AF"
                    style={inputStyle}
                  />
                </View>

                <View style={styles.field}>
                  <Text style={[styles.label, { color: theme.textSecondary }]}>
                    Khmer Name (optional)
                  </Text>
                  <TextInput
                    value={nameKh}
                    onChangeText={setNameKh}
                    placeholder="Optional"
                    placeholderTextColor="#9CA3AF"
                    style={inputStyle}
                  />
                </View>

                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>
                    PRODUCTS IN COMBO ({selectedItems.length})
                  </Text>
                  <View style={styles.sectionActions}>
                    {selectedItems.length > 0 ? (
                      <Pressable
                        onPress={clearSelectedProducts}
                        hitSlop={6}
                        accessibilityLabel="Clear all products"
                        style={[
                          styles.clearProductsBtn,
                          { backgroundColor: theme.backgroundElement },
                        ]}>
                        <Text style={[styles.clearProductsText, { color: theme.textSecondary }]}>
                          ×
                        </Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      onPress={() => {
                        Keyboard.dismiss();
                        setStep('picker');
                      }}
                      style={[styles.addProductBtn, { backgroundColor: theme.backgroundElement }]}>
                      <Text style={[styles.addProductText, { color: theme.text }]}>
                        + Add Products
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {selectedItems.length === 0 ? (
                  <Pressable
                    onPress={() => {
                      Keyboard.dismiss();
                      setStep('picker');
                    }}
                    style={[styles.emptyBox, { backgroundColor: theme.backgroundElement }]}>
                    <Text style={styles.emptyIcon}>📦</Text>
                    <Text style={[styles.emptyLabel, { color: theme.textSecondary }]}>
                      Tap + Add Products to build this combo
                    </Text>
                  </Pressable>
                ) : (
                  <View style={styles.selectedList}>
                    {selectedItems.map(({ product, quantity }) => {
                      const maxStock = Number(product.stock_quantity) || 0;
                      const isAtMax = quantity >= maxStock;

                      return (
                        <View
                          key={product.id}
                          style={[
                            styles.productRow,
                            { backgroundColor: theme.backgroundElement },
                          ]}>
                          <View style={[styles.thumbWrap, { backgroundColor: theme.background }]}>
                            {product.image_url ? (
                              <Image
                                source={{ uri: product.image_url }}
                                style={styles.thumb}
                                contentFit="cover"
                              />
                            ) : (
                              <Text style={styles.thumbPlaceholder}>📦</Text>
                            )}
                          </View>

                          <View style={styles.productInfo}>
                            <Text style={[styles.productName, { color: theme.text }]} numberOfLines={1}>
                              {product.name}
                            </Text>
                            <Text style={[styles.productMeta, { color: theme.textSecondary }]}>
                              {formatPrice(product.price)} · Stock: {maxStock}
                            </Text>
                          </View>

                          <View style={styles.stepper}>
                            <Pressable
                              onPress={() => setItemQty(product.id, quantity - 1, maxStock)}
                              style={[styles.stepBtn, { backgroundColor: theme.background }]}>
                              <Text style={[styles.stepBtnText, { color: theme.text }]}>−</Text>
                            </Pressable>
                            <TextInput
                              value={qtyDrafts[product.id] ?? String(quantity)}
                              onChangeText={(text) =>
                                handleQtyInputChange(product.id, text, maxStock)
                              }
                              onBlur={() => handleQtyInputBlur(product.id)}
                              keyboardType="number-pad"
                              returnKeyType="done"
                              selectTextOnFocus
                              style={[
                                styles.stepQtyInput,
                                { backgroundColor: theme.background, color: theme.text },
                              ]}
                            />
                            <Pressable
                              disabled={isAtMax}
                              onPress={() => setItemQty(product.id, quantity + 1, maxStock)}
                              style={[
                                styles.stepBtn,
                                { backgroundColor: theme.text, opacity: isAtMax ? 0.35 : 1 },
                              ]}>
                              <Text style={[styles.stepBtnText, { color: theme.background }]}>+</Text>
                            </Pressable>
                          </View>

                          <Pressable
                            onPress={() => setItemQty(product.id, 0, maxStock)}
                            hitSlop={6}
                            accessibilityLabel={`Remove ${product.name}`}
                            style={[styles.removeItemBtn, { backgroundColor: theme.background }]}>
                            <Text style={[styles.removeItemText, { color: theme.textSecondary }]}>
                              ×
                            </Text>
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                )}

                {error ? <Text style={styles.errorText}>{error}</Text> : null}
              </ScrollView>

              <View style={styles.footer}>
                <View style={styles.totalRow}>
                  <Text style={[styles.totalLabel, { color: theme.textSecondary }]}>
                    Estimated Combo Value
                  </Text>
                  <Text style={[styles.totalValue, { color: theme.text }]}>
                    {formatPrice(estimatedTotal)}
                  </Text>
                </View>

                <View style={styles.actions}>
                  <Pressable
                    onPress={handleClose}
                    disabled={submitting}
                    style={[styles.cancelBtn, { backgroundColor: theme.background }]}>
                    <Text style={[styles.cancelText, { color: theme.text }]}>Cancel</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleSubmit}
                    disabled={submitting}
                    style={[styles.saveBtn, { backgroundColor: theme.text }]}>
                    {submitting ? (
                      <ActivityIndicator size="small" color={theme.background} />
                    ) : (
                      <Text style={[styles.saveText, { color: theme.background }]}>
                        {isEditing ? 'Update Combo' : 'Save Combo'}
                      </Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </>
          ) : (
            <>
              <View style={styles.headerRow}>
                <View>
                  <Text style={[styles.title, { color: theme.text }]}>Select Products</Text>
                  <Text style={[styles.pickerSub, { color: theme.textSecondary }]}>
                    {selectedItems.length > 0
                      ? `${selectedItems.length} product(s) selected`
                      : 'Tap + Add to include products'}
                  </Text>
                </View>

                <Pressable
                  onPress={() => setStep('form')}
                  style={[styles.doneBtn, { backgroundColor: theme.text }]}>
                  <Text style={[styles.doneBtnText, { color: theme.background }]}>Done</Text>
                </Pressable>
              </View>

              <TextInput
                value={pickerSearch}
                onChangeText={setPickerSearch}
                placeholder="Search by name, Khmer name, or barcode..."
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                clearButtonMode="while-editing"
                style={[
                  styles.pickerSearch,
                  { backgroundColor: theme.backgroundElement, color: theme.text },
                ]}
              />

              {loadingProducts ? (
                <View style={styles.pickerCenter}>
                  <ActivityIndicator size="large" color={theme.text} />
                </View>
              ) : productsError ? (
                <View style={styles.pickerCenter}>
                  <Text style={[styles.errorText, { textAlign: 'center' }]}>{productsError}</Text>
                  <Pressable
                    onPress={loadProducts}
                    style={[styles.doneBtn, { backgroundColor: theme.text }]}>
                    <Text style={[styles.doneBtnText, { color: theme.background }]}>Retry</Text>
                  </Pressable>
                </View>
              ) : (
                <FlatList
                  data={filteredProducts}
                  keyExtractor={(item) => String(item.id)}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.pickerList}
                  renderItem={({ item }) => {
                    const qty = selectedMap[item.id] ?? 0;
                    const stock = Number(item.stock_quantity) || 0;
                    const isOutOfStock = stock <= 0;
                    const isAtMax = qty >= stock;

                    return (
                      <View
                        style={[
                          styles.productRow,
                          {
                            backgroundColor: theme.backgroundElement,
                            borderColor: qty > 0 ? theme.text : 'transparent',
                            borderWidth: 1.5,
                            opacity: isOutOfStock ? 0.5 : 1,
                          },
                        ]}>
                        <View style={[styles.thumbWrap, { backgroundColor: theme.background }]}>
                          {item.image_url ? (
                            <Image
                              source={{ uri: item.image_url }}
                              style={styles.thumb}
                              contentFit="cover"
                            />
                          ) : (
                            <Text style={styles.thumbPlaceholder}>📦</Text>
                          )}
                        </View>

                        <View style={styles.productInfo}>
                          <Text style={[styles.productName, { color: theme.text }]} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={[styles.productMeta, { color: theme.textSecondary }]}>
                            {formatPrice(item.price)} · Stock: {stock}
                          </Text>
                        </View>

                        {qty > 0 ? (
                          <View style={styles.stepper}>
                            <Pressable
                              onPress={() => setItemQty(item.id, qty - 1, stock)}
                              style={[styles.stepBtn, { backgroundColor: theme.background }]}>
                              <Text style={[styles.stepBtnText, { color: theme.text }]}>−</Text>
                            </Pressable>
                            <TextInput
                              value={qtyDrafts[item.id] ?? String(qty)}
                              onChangeText={(text) => handleQtyInputChange(item.id, text, stock)}
                              onBlur={() => handleQtyInputBlur(item.id)}
                              keyboardType="number-pad"
                              returnKeyType="done"
                              selectTextOnFocus
                              style={[
                                styles.stepQtyInput,
                                { backgroundColor: theme.background, color: theme.text },
                              ]}
                            />
                            <Pressable
                              disabled={isAtMax}
                              onPress={() => setItemQty(item.id, qty + 1, stock)}
                              style={[
                                styles.stepBtn,
                                { backgroundColor: theme.text, opacity: isAtMax ? 0.35 : 1 },
                              ]}>
                              <Text style={[styles.stepBtnText, { color: theme.background }]}>
                                +
                              </Text>
                            </Pressable>
                          </View>
                        ) : (
                          <Pressable
                            disabled={isOutOfStock}
                            onPress={() => setItemQty(item.id, 1, stock)}
                            style={[
                              styles.quickAddBtn,
                              { backgroundColor: theme.background, opacity: isOutOfStock ? 0.5 : 1 },
                            ]}>
                            <Text style={[styles.quickAddText, { color: theme.text }]}>
                              {isOutOfStock ? 'Out' : '+ Add'}
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    );
                  }}
                  ListEmptyComponent={
                    <View style={styles.pickerCenter}>
                      <Text style={{ color: theme.textSecondary }}>No products found</Text>
                    </View>
                  }
                />
              )}
            </>
          )}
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
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    maxHeight: '88%',
  },
  pickerSheet: {
    height: '84%',
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.three,
    gap: Spacing.two,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
  },
  pickerSub: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 20,
    fontWeight: '600',
    lineHeight: 22,
  },
  form: {
    gap: Spacing.three,
    paddingBottom: Spacing.three,
  },
  field: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 14,
    fontSize: 15,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  sectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearProductsBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearProductsText: {
    fontSize: 18,
    fontWeight: '600',
    lineHeight: 20,
  },
  addProductBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  addProductText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyBox: {
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#D1D5DB',
    paddingVertical: 24,
    alignItems: 'center',
    gap: 6,
  },
  emptyIcon: {
    fontSize: 24,
  },
  emptyLabel: {
    fontSize: 13,
  },
  selectedList: {
    gap: Spacing.two,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
  },
  thumbWrap: {
    width: 42,
    height: 42,
    borderRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  thumbPlaceholder: {
    fontSize: 20,
  },
  productInfo: {
    flex: 1,
    gap: 2,
  },
  productName: {
    fontSize: 14,
    fontWeight: '700',
  },
  productMeta: {
    fontSize: 12,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepBtn: {
    width: 34,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 17,
    fontWeight: '700',
  },
  stepQtyInput: {
    minWidth: 52,
    height: 36,
    paddingHorizontal: 8,
    paddingVertical: 0,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
  },
  removeItemBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeItemText: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 18,
  },
  quickAddBtn: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddText: {
    fontSize: 12,
    fontWeight: '700',
  },
  doneBtn: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  pickerSearch: {
    height: 44,
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    fontSize: 14,
    marginBottom: Spacing.three,
  },
  pickerList: {
    gap: Spacing.two,
    paddingBottom: Spacing.three,
  },
  pickerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.six,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E7EB',
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  cancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: {
    fontSize: 14,
    fontWeight: '700',
  },
});

import { createPosProduct, updatePosProduct } from '@/features/products/api/products.api';
import { Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';
import type { PosProduct } from '@/shared/types/product.types';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface CreateProductSheetProps {
  visible: boolean;
  product?: PosProduct | null;
  onClose: () => void;
  onCreated?: () => void;
  onUpdated?: (product: PosProduct) => void;
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const INITIAL_FORM = {
  name: '',
  name_kh: '',
  barcode: '',
  price: '',
  stock_quantity: '',
  image_url: '',
};

export function CreateProductSheet({
  visible,
  product,
  onClose,
  onCreated,
  onUpdated,
}: CreateProductSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const isEditMode = Boolean(product);
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(0);
  const priceInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!visible) return;
    if (product) {
      setForm({
        name: product.name ?? '',
        name_kh: product.name_kh ?? '',
        barcode: product.barcode ?? '',
        price: String(product.price ?? ''),
        stock_quantity: String(product.stock_quantity ?? 0),
        image_url: product.image_url ?? '',
      });
    } else {
      setForm(INITIAL_FORM);
    }
    setError(null);
  }, [visible, product]);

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

  const updateField = (key: keyof typeof INITIAL_FORM, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleClose = () => {
    if (submitting) return;
    setForm(INITIAL_FORM);
    setError(null);
    onClose();
  };

  const handlePickImage = async () => {
    if (submitting) return;
    setError(null);

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.75,
        base64: true,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      const estimatedBytes = asset.fileSize ?? (asset.base64 ? (asset.base64.length * 3) / 4 : 0);

      if (estimatedBytes > MAX_IMAGE_BYTES) {
        setError('Image is larger than 2 MB. Please choose a smaller image.');
        return;
      }

      if (asset.base64) {
        const mimeType = asset.mimeType || 'image/jpeg';
        updateField('image_url', `data:${mimeType};base64,${asset.base64}`);
      } else if (asset.uri) {
        updateField('image_url', asset.uri);
      }
    } catch {
      setError('Unable to pick image.');
    }
  };

  const handleSubmit = async () => {
    const name = form.name.trim();
    const price = Number(form.price);
    const stock = form.stock_quantity.trim() ? Number(form.stock_quantity) : 0;

    if (!name) {
      setError('Product name is required.');
      return;
    }
    if (!form.price.trim() || !Number.isFinite(price) || price < 0) {
      setError('Please enter a valid price.');
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      setError('Initial stock must be 0 or higher.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        name,
        name_kh: form.name_kh.trim(),
        barcode: form.barcode.trim(),
        price,
        image_url: form.image_url,
        stock_quantity: Math.trunc(stock),
        description: product?.description ?? '',
        discount_percent: Number(product?.discount_percent) || 0,
        is_available: product?.is_available ?? true,
      };

      if (product) {
        const res = await updatePosProduct(product.id, payload);
        onUpdated?.(res.data);
      } else {
        await createPosProduct(payload);
        onCreated?.();
      }

      setForm(INITIAL_FORM);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : product
            ? 'Failed to update product'
            : 'Failed to create product'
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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={handleClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              paddingBottom: Math.max(insets.bottom, Spacing.four),
            },
          ]}>
          <View style={styles.handle} />
          <Text style={[styles.title, { color: theme.text }]}>
            {isEditMode ? 'Edit Product' : 'Add Product'}
          </Text>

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
              <Text style={[styles.label, { color: theme.textSecondary }]}>Name</Text>
              <TextInput
                value={form.name}
                onChangeText={(v) => updateField('name', v)}
                placeholder="Product name"
                placeholderTextColor="#9CA3AF"
                style={inputStyle}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Khmer Name</Text>
              <TextInput
                value={form.name_kh}
                onChangeText={(v) => updateField('name_kh', v)}
                placeholder="Optional"
                placeholderTextColor="#9CA3AF"
                style={inputStyle}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                Barcode (Numbers only)
              </Text>
              <TextInput
                value={form.barcode}
                onChangeText={(v) => updateField('barcode', v.replace(/\D/g, ''))}
                placeholder="Enter barcode number"
                placeholderTextColor="#9CA3AF"
                keyboardType="number-pad"
                style={inputStyle}
              />
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Price</Text>
              <Pressable
                onPress={() => priceInputRef.current?.focus()}
                style={[styles.priceInputWrap, { backgroundColor: theme.background }]}>
                <TextInput
                  ref={priceInputRef}
                  value={form.price}
                  onChangeText={(v) => updateField('price', v.replace(/\D/g, ''))}
                  placeholder="0"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  style={[styles.priceInput, { color: theme.text }]}
                />
                <Text style={[styles.currencySymbol, { color: theme.textSecondary }]}>៛</Text>
              </Pressable>
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>
                Product Image <Text style={styles.hintText}>(max 2 MB)</Text>
              </Text>

              <Pressable
                onPress={handlePickImage}
                disabled={submitting}
                style={[styles.uploadBox, { backgroundColor: theme.backgroundElement }]}>
                {form.image_url ? (
                  <View style={styles.previewWrap}>
                    <Image
                      source={{ uri: form.image_url }}
                      style={styles.previewImage}
                      contentFit="cover"
                    />
                    <Pressable
                      onPress={() => updateField('image_url', '')}
                      hitSlop={8}
                      style={styles.removeBadge}>
                      <Text style={styles.removeBadgeText}>Remove</Text>
                    </Pressable>
                  </View>
                ) : (
                  <>
                    <Text style={styles.uploadIcon}>🖼️</Text>
                    <Text style={[styles.uploadText, { color: theme.textSecondary }]}>
                      Click to upload · JPG, PNG, WEBP
                    </Text>
                  </>
                )}
              </Pressable>
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: theme.textSecondary }]}>Initial Stock</Text>
              <TextInput
                value={form.stock_quantity}
                onChangeText={(v) => updateField('stock_quantity', v.replace(/\D/g, ''))}
                placeholder="0"
                placeholderTextColor="#9CA3AF"
                keyboardType="number-pad"
                style={inputStyle}
              />
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </ScrollView>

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
                  {isEditMode ? 'Update' : 'Save'}
                </Text>
              )}
            </Pressable>
          </View>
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
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: Spacing.three,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: Spacing.three,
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
  hintText: {
    fontWeight: '400',
    color: '#9CA3AF',
  },
  input: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 14,
    fontSize: 15,
  },
  priceInputWrap: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  priceInput: {
    flexShrink: 1,
    height: '100%',
    padding: 2,
    fontSize: 15,
  },
  currencySymbol: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    includeFontPadding: false,
    textAlignVertical: 'center',
    transform: [{ translateY: 5 }],
  },
  uploadBox: {
    height: 120,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    gap: 8,
  },
  uploadIcon: {
    fontSize: 28,
  },
  uploadText: {
    fontSize: 13,
  },
  previewWrap: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  removeBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  removeBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  cancelBtn: {
    height: 42,
    paddingHorizontal: 18,
    borderRadius: 10,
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
    height: 42,
    paddingHorizontal: 22,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 76,
  },
  saveText: {
    fontSize: 14,
    fontWeight: '700',
  },
});

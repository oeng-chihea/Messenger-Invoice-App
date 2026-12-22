import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { ConfirmDialog } from '@/shared/context/DialogContext';
import { useColorScheme } from '@/shared/hooks/use-color-scheme';
import { useTheme } from '@/shared/hooks/use-theme';
import type { FrontStoreItem } from '@/shared/types/front-store.types';

export type ActionSheetTab = 'send' | 'adjust';

function formatPrice(value: string | number) {
  const n = Number(value) || 0;
  return `${Math.round(n).toLocaleString()}៛`;
}

interface FrontStoreActionSheetProps {
  product: FrontStoreItem | null;
  initialTab: ActionSheetTab;
  canSendBackStore: boolean;
  canAdjustStock: boolean;
  submitting: boolean;
  onClose: () => void;
  onSendToPos: (product: FrontStoreItem, quantity: number) => Promise<void>;
  onAdjustLiveStock: (product: FrontStoreItem, stockQuantity: number) => Promise<void>;
}

export function FrontStoreActionSheet({
  product,
  initialTab,
  canSendBackStore,
  canAdjustStock,
  submitting,
  onClose,
  onSendToPos,
  onAdjustLiveStock,
}: FrontStoreActionSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === 'dark';

  const [tab, setTab] = useState<ActionSheetTab>('send');
  const [sendQtyText, setSendQtyText] = useState('0');
  const [adjustQtyText, setAdjustQtyText] = useState('0');
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<
    { type: 'send'; qty: number } | { type: 'adjust'; qty: number } | null
  >(null);

  useEffect(() => {
    if (!product) return;
    const available = Number(product.back_store_quantity) || 0;
    const live = Number(product.stock_quantity) || 0;
    const allowSend = available > 0 && canSendBackStore;

    const nextTab: ActionSheetTab =
      initialTab === 'send' && allowSend
        ? 'send'
        : canAdjustStock
        ? 'adjust'
        : 'send';

    setTab(nextTab);
    setSendQtyText('0');
    setAdjustQtyText(String(live));
    setError(null);
    setPendingAction(null);
  }, [product, initialTab, canSendBackStore, canAdjustStock]);

  if (!product) return null;

  const available = Number(product.back_store_quantity) || 0;
  const currentLive = Number(product.stock_quantity) || 0;
  const allowSend = available > 0 && canSendBackStore;
  const showTabs = allowSend && canAdjustStock;
  const subtitle = [product.name_kh, formatPrice(product.price)].filter(Boolean).join(' · ');

  const parsedSendQty = Number.parseInt(sendQtyText || '0', 10) || 0;
  const clampedSendPreview = Math.max(0, Math.min(available, parsedSendQty));
  const parsedAdjustQty = Number.parseInt(adjustQtyText || '0', 10) || 0;
  const adjustDiff = parsedAdjustQty - currentLive;

  const normalizeDigits = (text: string) =>
    text.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');

  const setSendValue = (next: number) => {
    const safe = Math.max(0, Math.min(available, Math.trunc(next)));
    setSendQtyText(String(safe));
    if (error) setError(null);
  };

  const setAdjustValue = (next: number) => {
    const safe = Math.max(0, Math.trunc(next));
    setAdjustQtyText(String(safe));
    if (error) setError(null);
  };

  const handleSubmit = () => {
    if (submitting) return;
    setError(null);

    if (tab === 'send' && allowSend) {
      const trimmed = sendQtyText.trim();
      const qty = Number(trimmed);
      if (!trimmed || !Number.isFinite(qty) || !Number.isInteger(qty) || qty <= 0) {
        setError('Quantity must be a positive whole number.');
        return;
      }
      if (qty > available) {
        setError(`Cannot send more than ${available} units in Back Store.`);
        return;
      }
      Keyboard.dismiss();
      setPendingAction({ type: 'send', qty });
      return;
    }

    const trimmed = adjustQtyText.trim();
    const qty = Number(trimmed);
    if (!trimmed || !Number.isFinite(qty) || !Number.isInteger(qty) || qty < 0) {
      setError('Please enter a non-negative whole stock number.');
      return;
    }
    Keyboard.dismiss();
    setPendingAction({ type: 'adjust', qty });
  };

  const handleConfirmAction = async () => {
    if (!pendingAction || submitting) return;
    try {
      if (pendingAction.type === 'send') {
        await onSendToPos(product, pendingAction.qty);
      } else {
        await onAdjustLiveStock(product, pendingAction.qty);
      }
      setPendingAction(null);
    } catch (err) {
      setPendingAction(null);
      setError(
        err instanceof Error
          ? err.message
          : pendingAction.type === 'send'
          ? 'Failed to move stock to POS.'
          : 'Failed to update live stock.'
      );
    }
  };

  const quickSendChips = [1, 5, 10].filter((n) => n < available);
  const emeraldText = isDark ? '#34D399' : '#059669';
  const emeraldBg = isDark ? 'rgba(16,185,129,0.20)' : 'rgba(16,185,129,0.14)';

  return (
    <Modal visible transparent animationType="slide" onRequestClose={submitting ? undefined : onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={submitting ? undefined : onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.background,
              paddingBottom: Math.max(insets.bottom, Spacing.four),
            },
          ]}>
          <View style={[styles.handle, { backgroundColor: theme.backgroundSelected }]} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={[styles.thumbBox, { backgroundColor: theme.backgroundElement }]}>
              {product.image_url ? (
                <Image
                  source={{ uri: product.image_url }}
                  style={styles.thumbImage}
                  contentFit="cover"
                />
              ) : (
                <SymbolView
                  name={{ ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' }}
                  size={20}
                  tintColor={theme.textSecondary}
                />
              )}
            </View>
            <View style={styles.headerInfo}>
              <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
                {product.name}
              </Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]} numberOfLines={1}>
                {subtitle}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              disabled={submitting}
              accessibilityLabel="Close"
              style={[styles.closeBtn, { backgroundColor: theme.backgroundElement }]}>
              <SymbolView
                name={{ ios: 'xmark', android: 'close', web: 'close' }}
                size={14}
                tintColor={theme.text}
                weight="bold"
              />
            </Pressable>
          </View>

          {/* Segmented Tab Switcher */}
          {showTabs ? (
            <View style={[styles.segmentWrap, { backgroundColor: theme.backgroundElement }]}>
              <Pressable
                onPress={() => {
                  setTab('send');
                  setError(null);
                }}
                style={[
                  styles.segmentBtn,
                  tab === 'send' && { backgroundColor: theme.background },
                ]}>
                <Text
                  style={[
                    styles.segmentText,
                    { color: tab === 'send' ? theme.text : theme.textSecondary },
                  ]}>
                  Move from Back ({available})
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setTab('adjust');
                  setError(null);
                }}
                style={[
                  styles.segmentBtn,
                  tab === 'adjust' && { backgroundColor: theme.background },
                ]}>
                <Text
                  style={[
                    styles.segmentText,
                    { color: tab === 'adjust' ? theme.text : theme.textSecondary },
                  ]}>
                  Adjust Live ({currentLive})
                </Text>
              </Pressable>
            </View>
          ) : null}

          {tab === 'send' && allowSend ? (
            <>
              {/* Live Transfer Preview */}
              <View style={[styles.previewRow, { backgroundColor: theme.backgroundElement }]}>
                <View>
                  <Text style={[styles.previewLabel, { color: theme.textSecondary }]}>
                    Back Store
                  </Text>
                  <Text style={[styles.previewValue, { color: theme.text }]}>
                    {available} → {available - clampedSendPreview}
                  </Text>
                </View>
                <Text style={[styles.arrow, { color: emeraldText }]}>→</Text>
                <View style={styles.previewRight}>
                  <Text style={[styles.previewLabel, { color: theme.textSecondary }]}>
                    Live POS
                  </Text>
                  <Text style={[styles.previewValue, { color: emeraldText }]}>
                    {currentLive} → {currentLive + clampedSendPreview}
                  </Text>
                </View>
              </View>

              {/* Stepper */}
              <View style={styles.stepperRow}>
                <Pressable
                  onPress={() => setSendValue(parsedSendQty - 1)}
                  style={[styles.stepBtn, { backgroundColor: theme.backgroundElement }]}>
                  <Text style={[styles.stepBtnText, { color: theme.text }]}>−</Text>
                </Pressable>
                <TextInput
                  value={sendQtyText}
                  onChangeText={(text) => {
                    setSendQtyText(normalizeDigits(text));
                    if (error) setError(null);
                  }}
                  keyboardType="number-pad"
                  style={[
                    styles.qtyInput,
                    { backgroundColor: theme.backgroundElement, color: theme.text },
                  ]}
                />
                <Pressable
                  onPress={() => setSendValue(parsedSendQty + 1)}
                  style={[styles.stepBtn, { backgroundColor: theme.backgroundElement }]}>
                  <Text style={[styles.stepBtnText, { color: theme.text }]}>+</Text>
                </Pressable>
              </View>

              {/* Quick Chips */}
              <View style={styles.quickRow}>
                {quickSendChips.map((n) => {
                  const active = parsedSendQty === n;
                  return (
                    <Pressable
                      key={n}
                      onPress={() => setSendValue(n)}
                      style={[
                        styles.quickChip,
                        { backgroundColor: active ? theme.text : theme.backgroundElement },
                      ]}>
                      <Text
                        style={[
                          styles.quickChipText,
                          { color: active ? theme.background : theme.text },
                        ]}>
                        {n}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setSendValue(available)}
                  style={[
                    styles.quickChip,
                    { backgroundColor: parsedSendQty === available ? '#10B981' : emeraldBg },
                  ]}>
                  <Text
                    style={[
                      styles.quickChipText,
                      { color: parsedSendQty === available ? '#FFFFFF' : emeraldText },
                    ]}>
                    All ({available})
                  </Text>
                </Pressable>
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <Pressable
                onPress={handleSubmit}
                disabled={submitting || clampedSendPreview <= 0}
                style={({ pressed }) => [
                  styles.submitBtn,
                  {
                    backgroundColor: '#10B981',
                    opacity: submitting || clampedSendPreview <= 0 ? 0.45 : pressed ? 0.8 : 1,
                  },
                ]}>
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={[styles.submitText, { color: '#FFFFFF' }]}>
                    Move {clampedSendPreview} pcs to Live POS
                  </Text>
                )}
              </Pressable>
            </>
          ) : (
            <>
              {/* Current vs New Diff */}
              <View style={[styles.previewRow, { backgroundColor: theme.backgroundElement }]}>
                <Text style={[styles.previewLabel, { color: theme.textSecondary }]}>
                  Current live stock
                </Text>
                <Text style={[styles.previewValue, { color: theme.text }]}>
                  {currentLive}
                  {adjustDiff !== 0
                    ? ` → ${parsedAdjustQty} (${adjustDiff > 0 ? `+${adjustDiff}` : adjustDiff})`
                    : ''}
                </Text>
              </View>

              {/* Stepper */}
              <View style={styles.stepperRow}>
                <Pressable
                  onPress={() => setAdjustValue(parsedAdjustQty - 1)}
                  style={[styles.stepBtn, { backgroundColor: theme.backgroundElement }]}>
                  <Text style={[styles.stepBtnText, { color: theme.text }]}>−</Text>
                </Pressable>
                <TextInput
                  value={adjustQtyText}
                  onChangeText={(text) => {
                    setAdjustQtyText(text.replace(/[^0-9]/g, ''));
                    if (error) setError(null);
                  }}
                  keyboardType="number-pad"
                  style={[
                    styles.qtyInput,
                    { backgroundColor: theme.backgroundElement, color: theme.text },
                  ]}
                />
                <Pressable
                  onPress={() => setAdjustValue(parsedAdjustQty + 1)}
                  style={[styles.stepBtn, { backgroundColor: theme.backgroundElement }]}>
                  <Text style={[styles.stepBtnText, { color: theme.text }]}>+</Text>
                </Pressable>
              </View>

              {/* Quick Delta Chips */}
              <View style={styles.quickRow}>
                <Pressable
                  onPress={() => setAdjustValue(parsedAdjustQty - 5)}
                  style={[styles.quickChip, { backgroundColor: theme.backgroundElement }]}>
                  <Text style={[styles.quickChipText, { color: theme.text }]}>−5</Text>
                </Pressable>
                <Pressable
                  onPress={() => setAdjustValue(parsedAdjustQty + 5)}
                  style={[styles.quickChip, { backgroundColor: theme.backgroundElement }]}>
                  <Text style={[styles.quickChipText, { color: theme.text }]}>+5</Text>
                </Pressable>
                <Pressable
                  onPress={() => setAdjustValue(parsedAdjustQty + 10)}
                  style={[styles.quickChip, { backgroundColor: theme.backgroundElement }]}>
                  <Text style={[styles.quickChipText, { color: theme.text }]}>+10</Text>
                </Pressable>
                <Pressable
                  onPress={() => setAdjustValue(0)}
                  style={[
                    styles.quickChip,
                    { backgroundColor: isDark ? 'rgba(239,68,68,0.20)' : '#FEE2E2' },
                  ]}>
                  <Text style={[styles.quickChipText, { color: '#EF4444' }]}>0</Text>
                </Pressable>
              </View>

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <Pressable
                onPress={handleSubmit}
                disabled={submitting}
                style={({ pressed }) => [
                  styles.submitBtn,
                  { backgroundColor: theme.text, opacity: submitting || pressed ? 0.8 : 1 },
                ]}>
                {submitting ? (
                  <ActivityIndicator size="small" color={theme.background} />
                ) : (
                  <Text style={[styles.submitText, { color: theme.background }]}>
                    Save Live Stock
                  </Text>
                )}
              </Pressable>
            </>
          )}
        </View>
      </KeyboardAvoidingView>

      <ConfirmDialog
        visible={Boolean(pendingAction)}
        title={pendingAction?.type === 'send' ? 'Confirm Stock Transfer' : 'Confirm Stock Update'}
        message={
          pendingAction?.type === 'send'
            ? `Move ${pendingAction.qty} pcs of "${product.name}" from Back Store to Live POS?`
            : pendingAction
            ? `Update live stock of "${product.name}" from ${currentLive} to ${pendingAction.qty} pcs?`
            : undefined
        }
        confirmLabel={
          pendingAction?.type === 'send' ? `Move ${pendingAction.qty} pcs` : 'Save Stock'
        }
        confirmColor={pendingAction?.type === 'send' ? '#10B981' : undefined}
        loading={submitting}
        onCancel={() => setPendingAction(null)}
        onConfirm={handleConfirmAction}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: Spacing.four,
    paddingTop: 10,
    gap: 14,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 2,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumbBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: { width: '100%', height: '100%' },
  headerInfo: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 16, fontWeight: '700', fontFamily: Fonts?.sans },
  subtitle: { fontSize: 12.5, fontFamily: Fonts?.sans },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentWrap: { flexDirection: 'row', padding: 4, borderRadius: 16, gap: 4 },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontSize: 12.5, fontWeight: '700', fontFamily: Fonts?.sans },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
  },
  previewRight: { alignItems: 'flex-end' },
  previewLabel: { fontSize: 12, fontWeight: '500', fontFamily: Fonts?.sans },
  previewValue: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
    fontFamily: Fonts?.sans,
  },
  arrow: { fontSize: 18, fontWeight: '700' },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 22, fontWeight: '600' },
  qtyInput: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    fontFamily: Fonts?.sans,
  },
  quickRow: { flexDirection: 'row', gap: 8 },
  quickChip: {
    flex: 1,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChipText: { fontSize: 13, fontWeight: '700', fontFamily: Fonts?.sans },
  errorText: { color: '#EF4444', fontSize: 12.5, fontWeight: '600', textAlign: 'center' },
  submitBtn: {
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  submitText: { fontSize: 15, fontWeight: '700', fontFamily: Fonts?.sans },
});

import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { parseCombinedRecipient } from '@/features/cart/utils/parseCombinedRecipient';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';

interface SendOrderModalProps {
  visible: boolean;
  customerName: string;
  submitting?: boolean;
  submitError?: string | null;
  onClearSubmitError?: () => void;
  onClose: () => void;
  onConfirm: (payload: { isPaid: boolean; phone: string; location: string }) => void;
}

export function SendOrderModal({
  visible,
  customerName,
  submitting = false,
  submitError = null,
  onClearSubmitError,
  onClose,
  onConfirm,
}: SendOrderModalProps) {
  const theme = useTheme();
  const [step, setStep] = useState<'payment' | 'recipient'>('payment');
  const [isPaid, setIsPaid] = useState<boolean | null>(null);
  const [combined, setCombined] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setStep('payment');
      setIsPaid(null);
      setCombined('');
      setError(null);
    }
  }, [visible]);

  const handleChoosePayment = (paid: boolean) => {
    setIsPaid(paid);
    setError(null);
    onClearSubmitError?.();
    setStep('recipient');
  };

  const handleBack = () => {
    setError(null);
    onClearSubmitError?.();
    setStep('payment');
  };

  const handleConfirm = () => {
    if (isPaid === null || submitting) return;

    const trimmed = combined.trim();
    if (!trimmed) {
      setError('Please enter phone number and address.');
      return;
    }

    const { phone, location } = parseCombinedRecipient(trimmed);
    if (!phone || !location) {
      setError(
        'Could not detect a phone number or address. Include both, e.g. "010 85 2010 Phnom Penh City".'
      );
      return;
    }

    setError(null);
    onClearSubmitError?.();
    onConfirm({ isPaid, phone, location });
  };

  if (!visible) return null;

  const displayedError = error ?? submitError;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      onRequestClose={submitting ? undefined : onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={submitting ? undefined : onClose} />

        <View style={[styles.card, { backgroundColor: theme.background }]}>
          {step === 'payment' ? (
            <>
              <Text style={[styles.title, { color: theme.text }]}>Send to Messenger</Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                ជ្រើសរើសសំណុំទូទាត់
              </Text>

              <View style={styles.paymentStack}>
                <Pressable
                  onPress={() => handleChoosePayment(true)}
                  accessibilityRole="button"
                  style={[styles.paymentBtn, styles.paidBtn]}>
                  <Text style={styles.paidBtnText}>✅ ទូទាត់</Text>
                </Pressable>

                <Pressable
                  onPress={() => handleChoosePayment(false)}
                  accessibilityRole="button"
                  style={[
                    styles.paymentBtn,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: theme.backgroundSelected,
                      borderWidth: 1.5,
                    },
                  ]}>
                  <Text style={[styles.unpaidBtnText, { color: theme.text }]}>
                    📦 មិនទាន់ទូទាត់
                  </Text>
                </Pressable>
              </View>

              <Pressable onPress={onClose} hitSlop={8} style={styles.cancelLink}>
                <Text style={[styles.cancelText, { color: theme.textSecondary }]}>Cancel</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={[styles.title, { color: theme.text }]}>បំពេញព័ត៌មានអ្នកទទួល</Text>
              <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                បញ្ចូលលេខទូរស័ព្ទ និងអាសយដ្ឋានដឹកជញ្ជូន
              </Text>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.text }]}>👤 Customer Name</Text>
                <TextInput
                  value={customerName}
                  editable={false}
                  style={[
                    styles.input,
                    { backgroundColor: theme.backgroundElement, color: theme.textSecondary },
                  ]}
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: theme.text }]}>
                  📱 Phone Number * &amp; 📍 Address / Location *
                </Text>
                <TextInput
                  value={combined}
                  onChangeText={(text) => {
                    setCombined(text);
                    if (error) setError(null);
                    if (submitError) onClearSubmitError?.();
                  }}
                  multiline
                  numberOfLines={3}
                  autoFocus
                  editable={!submitting}
                  placeholder="e.g. 010 85 2010 Phnom Penh City"
                  placeholderTextColor={theme.textSecondary}
                  style={[
                    styles.input,
                    styles.textArea,
                    { backgroundColor: theme.backgroundElement, color: theme.text },
                  ]}
                />
                <Text style={[styles.hint, { color: theme.textSecondary }]}>
                  Type phone number and address together, e.g. 010 85 2010 Phnom Penh
                </Text>
                {displayedError ? <Text style={styles.errorText}>{displayedError}</Text> : null}
              </View>

              <View style={styles.actions}>
                <Pressable
                  onPress={handleBack}
                  disabled={submitting}
                  style={[styles.actionBtn, { backgroundColor: theme.backgroundElement }]}>
                  <Text style={[styles.backText, { color: theme.text }]}>Back</Text>
                </Pressable>

                <Pressable
                  onPress={handleConfirm}
                  disabled={submitting}
                  style={[styles.actionBtn, { backgroundColor: theme.text }]}>
                  {submitting ? (
                    <ActivityIndicator size="small" color={theme.background} />
                  ) : (
                    <Text style={[styles.confirmText, { color: theme.background }]}>
                      ✅ Confirm
                    </Text>
                  )}
                </Pressable>
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 22,
    padding: Spacing.four,
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    fontFamily: Fonts?.sans,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: Spacing.four,
  },
  paymentStack: {
    gap: Spacing.three,
  },
  paymentBtn: {
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paidBtn: {
    backgroundColor: '#16A34A',
  },
  paidBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  unpaidBtnText: {
    fontSize: 17,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  cancelLink: {
    marginTop: Spacing.three,
    alignItems: 'center',
    paddingVertical: 6,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: Fonts?.sans,
  },
  field: {
    gap: 6,
    marginBottom: Spacing.three,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Fonts?.sans,
  },
  input: {
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: Fonts?.sans,
  },
  textArea: {
    minHeight: 88,
    textAlignVertical: 'top',
  },
  hint: {
    fontSize: 11,
    fontFamily: Fonts?.sans,
  },
  errorText: {
    fontSize: 12,
    color: '#DC2626',
    fontFamily: Fonts?.sans,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  actionBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backText: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  confirmText: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
});

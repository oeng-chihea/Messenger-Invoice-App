import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useColorScheme } from '@/shared/hooks/use-color-scheme';
import { useTheme } from '@/shared/hooks/use-theme';

export type DialogVariant = 'success' | 'danger' | 'warning' | 'info';

export interface DialogDetailRow {
  label: string;
  value: string;
  badge?: {
    bg: string;
    fg: string;
  };
  emphasis?: boolean;
  numberOfLines?: number;
}

export interface DialogOptions {
  variant?: DialogVariant;
  icon?: SymbolViewProps['name'];
  title: string;
  subtitle?: string;
  details?: DialogDetailRow[];
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm?: () => void | Promise<void>;
}

interface ActiveDialog extends DialogOptions {
  id: number;
}

interface DialogContextValue {
  show: (options: DialogOptions) => void;
  success: (options: Omit<DialogOptions, 'variant'>) => void;
  error: (options: Omit<DialogOptions, 'variant'>) => void;
  confirm: (options: DialogOptions) => void;
  close: () => void;
}

const DEFAULT_ICONS: Record<DialogVariant, SymbolViewProps['name']> = {
  success: { ios: 'checkmark', android: 'check', web: 'check' },
  danger: { ios: 'trash', android: 'delete', web: 'delete' },
  warning: { ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
};

const DialogContext = createContext<DialogContextValue | null>(null);

export function DialogProvider({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const isDark = useColorScheme() === 'dark';
  const dialogIdRef = useRef(0);
  const [current, setCurrent] = useState<ActiveDialog | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const scale = useSharedValue(0.7);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (current) {
      scale.value = 0.7;
      opacity.value = 0;
      scale.value = withSpring(1, { damping: 14, stiffness: 200 });
      opacity.value = withTiming(1, { duration: 180 });
    }
  }, [current, opacity, scale]);

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  const show = useCallback((options: DialogOptions) => {
    const nextId = ++dialogIdRef.current;
    setLoading(false);
    setErrorMessage(null);
    setCurrent({ ...options, id: nextId });
  }, []);
  
  const success = useCallback(
    (options: Omit<DialogOptions, 'variant'>) => {
      show({ ...options, variant: 'success', confirmLabel: options.confirmLabel ?? 'Done' });
    },
    [show]
  );

  const error = useCallback(
    (options: Omit<DialogOptions, 'variant'>) => {
      show({
        icon: { ios: 'exclamationmark.triangle', android: 'error', web: 'error' },
        confirmLabel: 'OK',
        ...options,
        variant: 'danger',
      });
    },
    [show]  
  );

  const confirm = useCallback(
    (options: DialogOptions) => {
      show({
        cancelLabel: 'Cancel',
        confirmLabel: 'Confirm',
        ...options,
      });
    },
    [show]
  );

  const close = useCallback(() => {
    dialogIdRef.current += 1;
    setLoading(false);
    setErrorMessage(null);
    setCurrent(null);
  }, []);

  const handleClose = useCallback(() => {
    if (loading) return;
    close();
  }, [close, loading]);

  const handleConfirm = useCallback(async () => {
    if (!current || loading) return;

    if (!current.onConfirm) {
      close();
      return;
    }

    const activeId = current.id;
    setLoading(true);
    setErrorMessage(null);
    try {
      await current.onConfirm();
      if (dialogIdRef.current === activeId) {
        setCurrent(null);
      }
    } catch (err) {
      if (dialogIdRef.current === activeId) {
        setErrorMessage(err instanceof Error ? err.message : 'Something went wrong');
      }
    } finally {
      if (dialogIdRef.current === activeId) {
        setLoading(false);
      }
    }
  }, [close, current, loading]);

  const value = useMemo<DialogContextValue>(
    () => ({ show, success, error, confirm, close }),
    [show, success, error, confirm, close]
  );

  const variant: DialogVariant = current?.variant ?? 'success';
  const palette: Record<DialogVariant, { halo: string; circle: string; iconTint: string }> = {
    success: {
      halo: isDark ? '#14532D' : '#DCFCE7',
      circle: '#16A34A',
      iconTint: '#FFFFFF',
    },
    danger: {
      halo: isDark ? '#450A0A' : '#FEE2E2',
      circle: '#DC2626',
      iconTint: '#FFFFFF',
    },
    warning: {
      halo: isDark ? '#451A03' : '#FEF3C7',
      circle: '#D97706',
      iconTint: '#FFFFFF',
    },
    info: {
      halo: theme.backgroundElement,
      circle: theme.text,
      iconTint: theme.background,
    },
  };

  const colors = palette[variant];
  const cancelLabel = current?.cancelLabel;
  const confirmLabel = current?.confirmLabel ?? 'Done';
  const isDestructive = current?.destructive ?? (variant === 'danger' && Boolean(cancelLabel));
  const confirmBg = isDestructive ? '#DC2626' : theme.text;
  const confirmFg = isDestructive ? '#FFFFFF' : theme.background;

  return (
    <DialogContext.Provider value={value}>
      {children}

      {current ? (
        <Modal visible transparent animationType="fade" onRequestClose={handleClose}>
          <View style={styles.overlay}>
            <Pressable style={styles.backdrop} onPress={handleClose} />

            <View style={[styles.card, { backgroundColor: theme.background }]}>
              <Animated.View
                style={[styles.iconHalo, { backgroundColor: colors.halo }, iconAnimatedStyle]}>
                <View style={[styles.iconCircle, { backgroundColor: colors.circle }]}>
                  <SymbolView
                    name={current.icon ?? DEFAULT_ICONS[variant]}
                    size={28}
                    tintColor={colors.iconTint}
                    weight="bold"
                  />
                </View>
              </Animated.View>

              <Text style={[styles.title, { color: theme. text }]}>{current.title}</Text>
              {current.subtitle ? (
                <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
                  {current.subtitle}
                </Text>
              ) : null}

              {current.details && current.details.length > 0 ? (
                <View style={[styles.detailsCard, { backgroundColor: theme.backgroundElement }]}>
                  {current.details.map((row, index) => (
                    <View key={`${row.label}-${index}`} style={styles.detailGroup}>
                      {row.emphasis ? (
                        <View
                          style={[styles.divider, { backgroundColor: theme.backgroundSelected }]}
                        />
                      ) : null}
                      <View style={styles.detailRow}>
                        <Text
                          style={[
                            row.emphasis ? styles.totalLabel : styles.detailLabel,
                            { color: row.emphasis ? theme.text : theme.textSecondary },
                          ]}>
                          {row.label}
                        </Text>
                        {row.badge ? (
                          <View style={[styles.statusBadge, { backgroundColor: row.badge.bg }]}>
                            <Text style={[styles.statusBadgeText, { color: row.badge.fg }]}>
                              {row.value}
                            </Text>
                          </View>
                        ) : (
                          <Text
                            style={[
                              row.emphasis ? styles.totalValue : styles.detailValue,
                              { color: theme.text },
                            ]}
                            numberOfLines={row.numberOfLines ?? 1}>
                            {row.value}
                          </Text>
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}

              {errorMessage ? (
                <View
                  style={[
                    styles.errorBox,
                    { backgroundColor: isDark ? '#450A0A' : '#FEE2E2' },
                  ]}>
                  <Text
                    style={[
                      styles.errorText,
                      { color: isDark ? '#FCA5A5' : '#B91C1C' },
                    ]}>
                    {errorMessage}
                  </Text>
                </View>
              ) : null}

              <View style={styles.actionsRow}>
                {cancelLabel ? (
                  <Pressable
                    onPress={handleClose}
                    disabled={loading}
                    accessibilityRole="button"
                    accessibilityLabel={cancelLabel}
                    style={({ pressed }) => [
                      styles.actionBtn,
                      {
                        backgroundColor: theme.backgroundElement,
                        opacity: loading ? 0.5 : pressed ? 0.8 : 1,
                      },
                    ]}>
                    <Text style={[styles.actionBtnText, { color: theme.text }]}>
                      {cancelLabel}
                    </Text>
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={() => void handleConfirm()}
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityLabel={confirmLabel}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    {
                      backgroundColor: confirmBg,
                      opacity: loading ? 0.75 : pressed ? 0.85 : 1,
                    },
                  ]}>
                  {loading ? (
                    <ActivityIndicator size="small" color={confirmFg} />
                  ) : (
                    <Text style={[styles.actionBtnText, { color: confirmFg }]}>
                      {confirmLabel}
                    </Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used inside DialogProvider');
  }
  return ctx;
}

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmColor?: string;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmColor,
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const backdropOpacity = useSharedValue(0);
  const cardScale = useSharedValue(0.88);
  const cardTranslateY = useSharedValue(14);

  useEffect(() => {
    if (!visible) return;
    backdropOpacity.value = 0;
    cardScale.value = 0.88;
    cardTranslateY.value = 14;
    backdropOpacity.value = withTiming(1, { duration: 160 });
    cardScale.value = withSpring(1, { damping: 16, stiffness: 240 });
    cardTranslateY.value = withSpring(0, { damping: 16, stiffness: 240 });
  }, [visible, backdropOpacity, cardScale, cardTranslateY]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const cardStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
    transform: [{ scale: cardScale.value }, { translateY: cardTranslateY.value }],
  }));

  if (!visible) return null;

  const confirmBg = confirmColor ?? theme.text;
  const confirmFg = confirmColor ? '#FFFFFF' : theme.background;

  return (
    <View style={[styles.confirmLayer, styles.overlay]}>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={loading ? undefined : onCancel} />
      </Animated.View>

      <Animated.View style={[styles.card, { backgroundColor: theme.background }, cardStyle]}>
        <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
        {message ? (
          <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{message}</Text>
        ) : null}

        <View style={styles.actionsRow}>
          <Pressable
            onPress={onCancel}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel={cancelLabel}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                backgroundColor: theme.backgroundElement,
                opacity: loading ? 0.5 : pressed ? 0.8 : 1,
              },
            ]}>
            <Text style={[styles.actionBtnText, { color: theme.text }]}>{cancelLabel}</Text>
          </Pressable>

          <Pressable
            onPress={() => void onConfirm()}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel={confirmLabel}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                backgroundColor: confirmBg,
                opacity: loading ? 0.75 : pressed ? 0.85 : 1,
              },
            ]}>
            {loading ? (
              <ActivityIndicator size="small" color={confirmFg} />
            ) : (
              <Text style={[styles.actionBtnText, { color: confirmFg }]}>{confirmLabel}</Text>
            )}
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  confirmLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 50,
  },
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
    maxWidth: 360,
    borderRadius: 24,
    padding: Spacing.four,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.2,
        shadowRadius: 24,
      },
      android: {
        elevation: 8,
      },
      web: {
        boxShadow: '0px 10px 28px rgba(0, 0, 0, 0.20)',
      },
    }),
  },
  iconHalo: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.three,
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    fontFamily: Fonts?.sans,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  detailsCard: {
    width: '100%',
    borderRadius: 16,
    padding: Spacing.three,
    gap: 10,
    marginTop: Spacing.four,
  },
  detailGroup: {
    gap: 10,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '500',
    fontFamily: Fonts?.sans,
  },
  detailValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Fonts?.sans,
    textAlign: 'right',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 2,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: Fonts?.sans,
  },
  errorBox: {
    width: '100%',
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    marginTop: Spacing.three,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Fonts?.sans,
    textAlign: 'center',
  },
  actionsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.four,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnText: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
});

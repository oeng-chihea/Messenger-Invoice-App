import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';
import type { PosCustomer } from '@/shared/types/customer.types';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned || cleaned.toLowerCase() === 'unknown user') return '';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Now';
  if (diffMin < 60) return `${diffMin}m`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;

  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d`;

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function isRecentlyActive(iso: string | null): boolean {
  if (!iso) return false;
  const ts = Date.parse(iso);
  return !Number.isNaN(ts) && Date.now() - ts < ONE_DAY_MS;
}

interface CustomerCardProps {
  customer: PosCustomer;
  selected?: boolean;
  onPress?: (customer: PosCustomer) => void;
}

export const CustomerCard = memo(function CustomerCard({
  customer,
  selected = false,
  onPress,
}: CustomerCardProps) {
  const theme = useTheme();

  const activityTime = customer.last_message_at ?? customer.created_at;
  const timeLabel = formatRelativeTime(activityTime);
  const recent = isRecentlyActive(customer.last_message_at);
  const initials = getInitials(customer.name);

  return (
    <Pressable
      onPress={onPress ? () => onPress(customer) : undefined}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.backgroundElement,
          borderColor: selected ? theme.text : 'transparent',
          opacity: pressed && onPress ? 0.8 : 1,
        },
      ]}>
      <View style={styles.avatarWrap}>
        <View style={[styles.avatar, { backgroundColor: theme.background }]}>
          {initials ? (
            <Text style={[styles.initials, { color: theme.text }]}>{initials}</Text>
          ) : (
            <SymbolView
              name={{ ios: 'person.fill', android: 'person', web: 'person' }}
              size={20}
              tintColor={theme.textSecondary}
            />
          )}
        </View>
        {recent ? (
          <View
            style={[
              styles.activeDot,
              { borderColor: theme.backgroundElement },
            ]}
          />
        ) : null}
      </View>

      <View style={styles.info}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
          {customer.name}
        </Text>
      </View>

      <View style={styles.right}>
        {timeLabel ? (
          <Text style={[styles.timeText, { color: theme.textSecondary }]}>
            {timeLabel}
          </Text>
        ) : null}
        {selected ? (
          <View style={[styles.checkBadge, { backgroundColor: theme.text }]}>
            <Text style={[styles.checkText, { color: theme.background }]}>✓</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 2,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    gap: 12,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  activeDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 13,
    height: 13,
    borderRadius: 7,
    backgroundColor: '#16A34A',
    borderWidth: 2,
  },
  info: {
    flex: 1,
    justifyContent: 'center',
  },
  name: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  right: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 4,
  },
  timeText: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: Fonts?.sans,
  },
  checkBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkText: {
    fontSize: 12,
    fontWeight: '800',
  },
});

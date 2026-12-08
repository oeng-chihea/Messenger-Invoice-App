import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/features/auth';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';

export default function HomeScreen() {
  const theme = useTheme();
  const { user, signOut } = useAuth();

  return (
    <SafeAreaView edges={['top']} style={[styles.safeArea, { backgroundColor: theme.background }]}>
      <View style={styles.container}>
        <Text style={[styles.title, { color: theme.text }]}>
          Welcome, {user?.displayName || user?.username}
        </Text>
        <Text style={[styles.role, { color: theme.textSecondary }]}>
          Role: {user?.role}
        </Text>

        <View style={styles.permissions}>
          {user?.permissions.map((perm) => (
            <View
              key={perm}
              style={[styles.badge, { backgroundColor: theme.backgroundElement }]}>
              <Text style={[styles.badgeText, { color: theme.text }]}>{perm}</Text>
            </View>
          ))}
        </View>

        <Pressable
          onPress={signOut}
          style={[styles.logoutBtn, { backgroundColor: theme.backgroundElement }]}>
          <Text style={[styles.logoutText, { color: theme.text }]}>Sign Out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    padding: Spacing.four,
    justifyContent: 'center',
    gap: Spacing.three,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
  },
  role: {
    fontSize: 16,
  },
  permissions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  badge: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  logoutBtn: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.three,
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600',
  },
});

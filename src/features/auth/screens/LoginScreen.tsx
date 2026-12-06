import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { BrandSplashCurtain } from '@/features/auth/components/BrandSplashCurtain';
import { useAuth } from '@/features/auth/context/AuthProvider';
import { useLoginHeroAnimation } from '@/features/auth/hooks/useLoginHeroAnimation';
import { Fonts, Spacing } from '@/shared/constants/theme';
import { useTheme } from '@/shared/hooks/use-theme';

const BRAND_GOLD = '#C29336';

export default function LoginScreen() {
  const theme = useTheme();
  const { signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'username' | 'password' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const hero = useLoginHeroAnimation();

  function handleFocus(field: 'username' | 'password') {
    setFocusedField(field);
    hero.setFieldFocused(true);
  }

  function handleBlur(field: 'username' | 'password') {
    setFocusedField((current) => {
      const next = current === field ? null : current;
      if (next === null) {
        hero.setFieldFocused(false);
      }
      return next;
    });
  }
  
// sign in

  async function handleSubmit() {
    if (!username.trim() || !password) {
      setError('Please enter your username and password');
      hero.triggerErrorShake();
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await signIn(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
      hero.triggerErrorShake();
    } finally {
      setSubmitting(false);
    }
  }

  //end


  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <StatusBar style={hero.introDone ? 'auto' : 'light'} animated />

  

      <BrandSplashCurtain
        visible={!hero.introDone}
        curtainStyle={hero.curtainStyle}
        taglineStyle={hero.taglineStyle}
      />

      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            scrollEnabled={hero.introDone}>
            <View style={styles.header}>
              <Animated.View style={[styles.logoStage, hero.logoStageStyle]}>
                <Animated.View pointerEvents="none" style={[styles.introRing, hero.introRingStyle]} />
                <View style={styles.logoCard}>
                  <Image
                    source={require('@/assets/images/gent-home-profile.png')}
                    style={styles.logo}
                    contentFit="cover"
                  />
                  <Animated.View pointerEvents="none" style={[styles.logoSheen, hero.sheenStyle]} />
                </View>
              </Animated.View>

              <Animated.Text style={[styles.title, { color: theme.text }, hero.titleStyle]}>
                Gent Home System
              </Animated.Text>
              <Animated.Text
                style={[styles.subtitle, { color: theme.textSecondary }, hero.subtitleStyle]}>
                Sign in to continue
              </Animated.Text>
            </View>

            <Animated.View
              pointerEvents={hero.introDone ? 'auto' : 'none'}
              style={[styles.form, hero.formShakeStyle]}>
              {error ? (
                <Animated.View entering={FadeInUp.duration(220)} style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </Animated.View>
              ) : null}

              <Animated.View style={[styles.field, hero.usernameFieldStyle]}>
                <Text style={[styles.label, { color: theme.text }]}>Username</Text>
                <TextInput
                  value={username}
                  onChangeText={setUsername}
                  onFocus={() => handleFocus('username')}
                  onBlur={() => handleBlur('username')}
                  placeholder="Enter username"
                  placeholderTextColor={theme.textSecondary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  style={[
                    styles.input,
                    {
                      backgroundColor: theme.backgroundElement,
                      color: theme.text,
                      borderColor: focusedField === 'username' ? BRAND_GOLD : 'transparent',
                    },
                  ]}
                />
              </Animated.View>

              <Animated.View style={[styles.field, hero.passwordFieldStyle]}>
                <Text style={[styles.label, { color: theme.text }]}>Password</Text>
                <View
                  style={[
                    styles.passwordWrap,
                    {
                      backgroundColor: theme.backgroundElement,
                      borderColor: focusedField === 'password' ? BRAND_GOLD : 'transparent',
                    },
                  ]}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => handleFocus('password')}
                    onBlur={() => handleBlur('password')}
                    placeholder="Enter password"
                    placeholderTextColor={theme.textSecondary}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handleSubmit}
                    style={[styles.passwordInput, { color: theme.text }]}
                  />
                  <Pressable
                    onPress={() => setShowPassword((prev) => !prev)}
                    style={styles.toggleBtn}>
                    <Text style={[styles.toggleText, { color: theme.textSecondary }]}>
                      {showPassword ? 'Hide' : 'Show'}
                    </Text>
                  </Pressable>
                </View>
              </Animated.View>

              <Animated.View style={hero.submitButtonStyle}>
                <Pressable
                  onPress={handleSubmit}
                  onPressIn={() => hero.setSubmitPressed(true)}
                  onPressOut={() => hero.setSubmitPressed(false)}
                  disabled={submitting}
                  style={({ pressed }) => [
                    styles.submitBtn,
                    {
                      backgroundColor: theme.text,
                      opacity: submitting || pressed ? 0.85 : 1,
                    },
                  ]}>
                  {submitting ? (
                    <ActivityIndicator color={theme.background} />
                  ) : (
                    <Text style={[styles.submitText, { color: theme.background }]}>Sign In</Text>
                  )}
                </Pressable>
              </Animated.View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  flex: {
    flex: 1,
  },
  ambientAura: {
    position: 'absolute',
    top: 90,
    alignSelf: 'center',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(212, 161, 59, 0.08)',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.five,
  },
  header: {
    alignItems: 'center',
    marginBottom: Spacing.five,
    overflow: 'visible',
  },
  logoStage: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.three,
  },
  introRing: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: 'rgba(212, 161, 59, 0.72)',
  },
  logoCard: {
    width: 104,
    height: 104,
    borderRadius: 24,
    overflow: 'hidden',
    shadowColor: '#2B333B',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 8,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  logoSheen: {
    position: 'absolute',
    top: -16,
    bottom: -16,
    width: 44,
    backgroundColor: 'rgba(255, 244, 214, 0.45)',
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    fontFamily: Fonts?.sans,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    marginTop: Spacing.one,
  },
  form: {
    gap: Spacing.three,
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  errorBox: {
    backgroundColor: '#FEE2E2',
    borderRadius: 12,
    padding: Spacing.three,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 14,
    fontWeight: '500',
  },
  field: {
    gap: Spacing.two,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  passwordWrap: {
    height: 50,
    borderRadius: 12,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: Spacing.three,
    paddingRight: Spacing.two,
  },
  passwordInput: {
    flex: 1,
    fontSize: 16,
    height: '100%',
  },
  toggleBtn: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '600',
  },
  submitBtn: {
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.two,
  },
  submitText: {
    fontSize: 16,
    fontWeight: '700',
  },
});

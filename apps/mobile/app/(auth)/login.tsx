import { useEffect, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Text } from '../../components/themed/Text';
import { ActionButton } from '../../components/themed/ActionButton';
import { Field } from '../../components/themed/Field';
import { TopoCard } from '../../components/themed/TopoCard';
import { Link, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthScreenHeader } from '../../components/account/AuthScreenHeader';
import { PasswordField } from '../../components/account/PasswordField';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { clearPendingGuestMerge, preparePendingGuestMerge } from '../../lib/accountConversion';
import { isAnonymousSession } from '../../lib/appSession';
import { useAppleAuth } from '../../hooks/useAppleAuth';
import { useGoogleAuth } from '../../hooks/useGoogleAuth';
import { supabase } from '../../lib/supabase';
import { Colors } from '../../constants/colors';
import { useI18n } from '../../lib/i18n';
import { ensureTrialStatusForSession } from '../../lib/trial';

export default function LoginScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const isGuestSession = isAnonymousSession(session);
  const {
    appleModule,
    appleAvailable,
    handleAppleLogin: signInWithApple,
    isAppleAuthCanceled,
  } = useAppleAuth({ session });
  const { googleModule, nativeGoogleEnabled, googleAvailable, handleGoogleLogin: signInWithGoogle } = useGoogleAuth({
    noOauthUrlMessage: t.auth.noOauthUrl,
    session,
  });

  useEffect(() => {
    let mounted = true;

    void supabase.auth.getSession().then(({ data }: { data: { session: Session | null } }) => {
      if (mounted) {
        setSession(data.session);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, nextSession: Session | null) => {
      if (mounted) {
        setSession(nextSession);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleGoogleLogin() {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      if (googleModule?.isErrorWithCode(e)) {
        if (
          e.code === googleModule.statusCodes.SIGN_IN_CANCELLED ||
          e.code === googleModule.statusCodes.IN_PROGRESS
        ) {
          setLoading(false);
          return;
        }
      }
      console.error('Google login error:', e);
      setError(t.auth.googleError);
    } finally {
      setLoading(false);
    }
  }

  async function handleAppleLogin() {
    if (!appleModule || !appleAvailable) return;

    setError(null);
    setLoading(true);

    try {
      await signInWithApple();
    } catch (e) {
      if (isAppleAuthCanceled(e)) {
        setLoading(false);
        return;
      }

      console.error('Apple login error:', e);
      setError(t.auth.appleError);
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin() {
    setError(null);
    setLoading(true);

    if (isGuestSession) {
      await preparePendingGuestMerge(session);
    } else {
      await clearPendingGuestMerge();
    }

    const { data, error: loginError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);

    if (loginError) {
      await clearPendingGuestMerge();
      setError(loginError.message);
      return;
    }

    await ensureTrialStatusForSession(data.session);
  }

  const showBack = router.canGoBack() || Boolean(session);
  const leaveAuth = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/catalog');
  };
  const showApple = Platform.OS === 'ios' && Boolean(appleModule && appleAvailable);
  const hasSocialAuth = showApple || googleAvailable;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[styles.inner, { paddingTop: insets.top + 12 }]}
        keyboardShouldPersistTaps="handled"
      >
        <AuthScreenHeader
          backLabel={t.common.back}
          backTestID="auth-login-back"
          onBack={showBack ? leaveAuth : undefined}
          title={t.auth.signInScreenSubtitle}
        />

        {isGuestSession ? (
          <TopoCard surface="cream" style={styles.infoCard}>
            <Text style={styles.infoTitle}>{t.auth.guestNoticeTitle}</Text>
            <Text style={styles.infoBody}>{t.auth.guestSignInNotice}</Text>
          </TopoCard>
        ) : null}

        {hasSocialAuth ? (
          <>
            {googleAvailable ? (
              nativeGoogleEnabled && googleModule ? (
                <View style={[styles.googleNativeButtonWrap, loading && styles.buttonDisabled]}>
                  <googleModule.GoogleSigninButton
                    color={googleModule.GoogleSigninButton.Color.Light}
                    disabled={loading}
                    onPress={handleGoogleLogin}
                    size={googleModule.GoogleSigninButton.Size.Wide}
                    style={styles.googleNativeButton}
                  />
                </View>
              ) : (
                <ActionButton
                  fullWidth
                  variant="secondary"
                  style={loading && styles.buttonDisabled}
                  onPress={handleGoogleLogin}
                  disabled={loading}
                >
                  {t.auth.googleCta}
                </ActionButton>
              )
            ) : null}

            {showApple && appleModule ? (
              <>
                {googleAvailable ? <View style={styles.altSpacing} /> : null}
                <View
                  pointerEvents={loading ? 'none' : 'auto'}
                  style={[styles.appleButtonWrap, loading && styles.buttonDisabled]}
                >
                  <appleModule.AppleAuthenticationButton
                    buttonStyle={appleModule.AppleAuthenticationButtonStyle.BLACK}
                    buttonType={appleModule.AppleAuthenticationButtonType.SIGN_IN}
                    cornerRadius={12}
                    onPress={() => void handleAppleLogin()}
                    style={styles.appleButton}
                  />
                </View>
              </>
            ) : null}

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>{t.auth.alternativeDivider}</Text>
              <View style={styles.dividerLine} />
            </View>
          </>
        ) : null}

        <Field
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          containerStyle={styles.field}
          keyboardType="email-address"
          label={t.auth.emailLabel}
          onChangeText={setEmail}
          placeholder={t.auth.emailPlaceholder}
          testID="auth-login-email"
          textContentType="emailAddress"
          value={email}
        />

        <PasswordField
          autoComplete="current-password"
          containerStyle={styles.field}
          hideLabel={t.auth.hidePassword}
          label={t.auth.passwordLabel}
          onChangeText={setPassword}
          showLabel={t.auth.showPassword}
          testID="auth-login-password"
          textContentType="password"
          value={password}
        />

        {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}

        <ActionButton
          fullWidth
          isLoading={loading}
          size="lg"
          testID="auth-login-submit"
          onPress={handleLogin}
          disabled={loading}
        >
          {t.auth.loginCta}
        </ActionButton>

        <View style={styles.signupRow}>
          <Text style={styles.signupText}>{t.auth.noAccount} </Text>
          <Link href="/(auth)/signup" asChild>
            <TouchableOpacity>
              <Text style={styles.signupLink}>{t.auth.signUpLink}</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  inner: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  infoCard: {
    marginBottom: 16,
  },
  infoTitle: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  infoBody: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  field: {
    marginBottom: 12,
  },
  error: {
    color: Colors.danger,
    fontSize: 14,
    marginBottom: 12,
    textAlign: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: Colors.border,
  },
  dividerText: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  appleButton: {
    width: '100%',
    height: 52,
  },
  appleButtonWrap: {
    alignSelf: 'stretch',
  },
  altSpacing: {
    height: 8,
  },
  googleNativeButtonWrap: {
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  googleNativeButton: {
    width: '100%',
    height: 52,
  },
  signupRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  signupText: {
    color: Colors.textSecondary,
    fontSize: 15,
  },
  signupLink: {
    color: Colors.brandPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
});

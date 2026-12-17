import { useEffect, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Pressable,
  View,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView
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
import { beginAnonymousEmailUpgrade } from '../../lib/accountConversion';
import { isAnonymousSession } from '../../lib/appSession';
import { markAwaitingEmailConfirmation } from '../../lib/authIntentAbandon';
import { signupConsentMetadata } from '../../lib/marketingEmailConsent';
import { useAppleAuth } from '../../hooks/useAppleAuth';
import { useGoogleAuth } from '../../hooks/useGoogleAuth';
import { supabase } from '../../lib/supabase';
import { Colors } from '../../constants/colors';
import { useI18n } from '../../lib/i18n';
import { ensureTrialStatusForSession } from '../../lib/trial';

const passwordHasRequiredShape = (value: string) =>
  value.length >= 8 && /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(value) && /\d/.test(value);

export default function SignupScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Opt-in marketing e-mail consent: unchecked by default, never required (GDPR).
  const [marketingEmailOptIn, setMarketingEmailOptIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const isGuestSession = isAnonymousSession(session);
  const {
    appleModule,
    appleAvailable,
    handleAppleLogin,
    isAppleAuthCanceled,
  } = useAppleAuth({ session });
  const { googleModule, nativeGoogleEnabled, googleAvailable, handleGoogleLogin } = useGoogleAuth({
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

  async function handleSignup() {
    setError(null);

    if (!passwordHasRequiredShape(password)) {
      setError(t.auth.passwordTooShort);
      return;
    }

    setLoading(true);
    const signupResult = isGuestSession
      ? await beginAnonymousEmailUpgrade({
          email,
          password,
          fullName,
          marketingEmailOptIn,
        })
      : await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName.trim() || undefined, ...signupConsentMetadata(marketingEmailOptIn) },
          },
        });
    setLoading(false);

    if (signupResult.error) {
      const lowered = signupResult.error.message.toLowerCase();
      if (lowered.includes('already registered') || lowered.includes('already exists')) {
        setError(t.auth.emailInUse);
      } else if (lowered.includes('password')) {
        setError(t.auth.passwordTooShort);
      } else {
        setError(signupResult.error.message);
      }
      return;
    }

    // A guest upgrade (`updateUser`) returns no session: read the current one, which is no
    // longer anonymous when the e-mail was applied without a confirmation step.
    const createdSession = isGuestSession
      ? (await supabase.auth.getSession()).data.session
      : 'session' in signupResult.data
        ? signupResult.data.session
        : null;
    if (createdSession && !isAnonymousSession(createdSession)) {
      await ensureTrialStatusForSession(createdSession);
      // The root guard routes the identified session (account intent resume included).
      return;
    }
    // Otherwise the e-mail must be confirmed first: the account intent must survive the exit
    // from the auth screens, the confirmation link may arrive later through auth/callback.
    markAwaitingEmailConfirmation();
    setSuccess(true);
  }

  async function handleGoogleSignup() {
    setError(null);
    setLoading(true);

    try {
      await handleGoogleLogin();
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

      console.error('Google signup error:', e);
      setError(t.auth.googleError);
    } finally {
      setLoading(false);
    }
  }

  async function handleAppleSignup() {
    if (!appleModule || !appleAvailable) return;

    setError(null);
    setLoading(true);

    try {
      await handleAppleLogin();
    } catch (e) {
      if (isAppleAuthCanceled(e)) {
        setLoading(false);
        return;
      }

      console.error('Apple signup error:', e);
      setError(t.auth.appleError);
    } finally {
      setLoading(false);
    }
  }

  const showBack = router.canGoBack() || Boolean(session);
  const leaveAuth = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(app)/catalog');
  };
  const showApple = Platform.OS === 'ios' && Boolean(appleModule && appleAvailable);
  const hasSocialAuth = showApple || googleAvailable;

  if (success) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar style="dark" />
        <View style={styles.inner}>
          <TopoCard surface="brand" variant="featured" style={styles.successCard}>
            <Text style={styles.successIcon}>OK</Text>
            <Text accessibilityRole="header" style={styles.successTitle}>
              {isGuestSession ? t.auth.guestAccountCreated : t.auth.accountCreated}
            </Text>
            <Text accessibilityLiveRegion="polite" style={styles.successText}>
              {t.auth.checkEmailAfterSignUp}
            </Text>
            <ActionButton fullWidth size="lg" onPress={() => router.replace('/(auth)/login')}>
              {t.auth.loginLink}
            </ActionButton>
          </TopoCard>
        </View>
      </View>
    );
  }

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
          backTestID="auth-signup-back"
          onBack={showBack ? leaveAuth : undefined}
          title={t.auth.signUpScreenSubtitle}
        />

        {isGuestSession ? (
          <TopoCard surface="cream" style={styles.infoCard}>
            <Text style={styles.infoTitle}>{t.auth.guestNoticeTitle}</Text>
            {/* One sentence: Google / Apple may land on an existing account, where the guest
                merge does not move gear checks, so the promise is qualified rather than absolute. */}
            <Text style={styles.infoBody}>{t.auth.guestConversionNotice}</Text>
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
                    onPress={handleGoogleSignup}
                    size={googleModule.GoogleSigninButton.Size.Wide}
                    style={styles.googleNativeButton}
                  />
                </View>
              ) : (
                <ActionButton
                  fullWidth
                  variant="secondary"
                  style={loading && styles.buttonDisabled}
                  onPress={handleGoogleSignup}
                  disabled={loading}
                >
                  {t.auth.googleSignUpCta}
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
                    buttonType={appleModule.AppleAuthenticationButtonType.SIGN_UP}
                    cornerRadius={12}
                    onPress={() => void handleAppleSignup()}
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
          autoCapitalize="words"
          autoComplete="given-name"
          containerStyle={styles.field}
          label={t.auth.firstNameLabel}
          onChangeText={setFullName}
          placeholder={t.auth.firstNamePlaceholder}
          testID="auth-signup-first-name"
          textContentType="givenName"
          value={fullName}
        />

        <Field
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          containerStyle={styles.field}
          keyboardType="email-address"
          label={t.auth.emailLabel}
          onChangeText={setEmail}
          placeholder={t.auth.emailPlaceholder}
          testID="auth-signup-email"
          textContentType="emailAddress"
          value={email}
        />

        <PasswordField
          autoComplete="new-password"
          containerStyle={styles.field}
          helper={t.auth.passwordHelp}
          hideLabel={t.auth.hidePassword}
          label={t.auth.passwordLabel}
          onChangeText={setPassword}
          showLabel={t.auth.showPassword}
          testID="auth-signup-password"
          textContentType="newPassword"
          value={password}
        />

        <Pressable
          accessibilityLabel={t.auth.marketingConsentLabel}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: marketingEmailOptIn }}
          hitSlop={6}
          onPress={() => setMarketingEmailOptIn((current) => !current)}
          style={styles.consentRow}
          testID="auth-signup-marketing-consent"
        >
          <Ionicons
            color={marketingEmailOptIn ? Colors.brandPrimary : Colors.textMuted}
            name={marketingEmailOptIn ? 'checkbox' : 'square-outline'}
            size={22}
          />
          <Text style={styles.consentText}>{t.auth.marketingConsentLabel}</Text>
        </Pressable>

        {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}

        <ActionButton
          fullWidth
          isLoading={loading}
          size="lg"
          testID="auth-signup-submit"
          onPress={handleSignup}
          disabled={loading}
        >
          {t.auth.signUpCta}
        </ActionButton>

        <View style={styles.loginRow}>
          <Text style={styles.loginText}>{t.auth.alreadyAccount} </Text>
          <Link href="/(auth)/login" asChild>
            <TouchableOpacity>
              <Text style={styles.loginLink}>{t.auth.loginLink}</Text>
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
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 16,
  },
  consentText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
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
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  loginText: {
    color: Colors.textSecondary,
    fontSize: 15,
  },
  loginLink: {
    color: Colors.brandPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  successIcon: {
    fontSize: 42,
    textAlign: 'center',
    marginBottom: 12,
    color: Colors.brandPrimary,
    fontWeight: '800',
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginBottom: 12,
  },
  successText: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  successCard: {
    marginTop: 48,
    paddingVertical: 24,
  },
});

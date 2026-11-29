import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { Alert } from 'react-native';

import { rememberAuthIntent, type AuthIntent } from '../../lib/authIntent';
import { useI18n } from '../../lib/i18n';

type PremiumIntentSource = Extract<AuthIntent, { kind: 'premium' }>['source'];

/**
 * A guest who touches the Premium price is told why an account comes first, then sent to sign-up
 * (or sign-in). The intent is stored so the purchase resumes once the account exists.
 */
export function usePremiumAccountPrompt(source: PremiumIntentSource, onProceed?: () => void) {
  const router = useRouter();
  const { t } = useI18n();

  return useCallback(() => {
    const continueTo = (path: '/(auth)/signup' | '/(auth)/login') => {
      void rememberAuthIntent({ kind: 'premium', source })
        .catch((caught) => console.warn('Unable to remember the Premium intent.', caught))
        .finally(() => {
          onProceed?.();
          router.push(path);
        });
    };

    Alert.alert(t.profile.premiumBlockTitle, t.profile.premiumAccountRequired, [
      { text: t.auth.sheetCreateAccount, onPress: () => continueTo('/(auth)/signup') },
      { text: t.auth.sheetSignIn, onPress: () => continueTo('/(auth)/login') },
      { text: t.auth.sheetLater, style: 'cancel' },
    ]);
  }, [
    onProceed,
    router,
    source,
    t.auth.sheetCreateAccount,
    t.auth.sheetLater,
    t.auth.sheetSignIn,
    t.profile.premiumAccountRequired,
    t.profile.premiumBlockTitle,
  ]);
}

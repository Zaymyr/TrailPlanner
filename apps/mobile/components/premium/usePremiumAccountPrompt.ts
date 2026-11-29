import { useCallback } from 'react';

import { useGuestAccountPrompt } from '../../hooks/useGuestAccountPrompt';
import { rememberAuthIntent, type AuthIntent } from '../../lib/authIntent';
import { useI18n } from '../../lib/i18n';

type PremiumIntentSource = Extract<AuthIntent, { kind: 'premium' }>['source'];

/**
 * A guest who touches the Premium price is told why an account comes first, in the same branded
 * sheet as the plan wall, then sent to sign-up (or sign-in). The intent is stored just before
 * leaving so the purchase resumes once the account exists; "Plus tard", the hardware back and a
 * tap outside the sheet close it without storing anything.
 */
export function usePremiumAccountPrompt(source: PremiumIntentSource, onProceed?: () => void) {
  const { t } = useI18n();
  const promptGuestAccount = useGuestAccountPrompt();

  return useCallback(() => {
    promptGuestAccount({
      source: 'premium',
      title: t.profile.premiumBlockTitle,
      message: t.profile.premiumAccountRequired,
      onConvert: async () => {
        try {
          await rememberAuthIntent({ kind: 'premium', source });
        } catch (caught) {
          console.warn('Unable to remember the Premium intent.', caught);
        }
        onProceed?.();
      },
    });
  }, [onProceed, promptGuestAccount, source, t.profile.premiumAccountRequired, t.profile.premiumBlockTitle]);
}

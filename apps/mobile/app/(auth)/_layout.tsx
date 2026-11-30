import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { isAnonymousSession } from '../../lib/appSession';
import { clearAuthIntentIfAbandoned } from '../../lib/authIntentAbandon';
import { supabase } from '../../lib/supabase';
import type { Session } from '@supabase/supabase-js';

export default function AuthLayout() {
  // Leaving sign-up / sign-in without an account abandons the stored account intent.
  useEffect(
    () => () => {
      void supabase.auth
        .getSession()
        .then(({ data }: { data: { session: Session | null } }) => clearAuthIntentIfAbandoned(Boolean(data.session) && !isAnonymousSession(data.session)))
        .catch((caught: unknown) => console.warn('Unable to settle the account intent.', caught));
    },
    [],
  );

  return <Stack screenOptions={{ headerShown: false }} />;
}

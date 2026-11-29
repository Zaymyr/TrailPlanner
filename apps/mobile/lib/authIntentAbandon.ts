import { consumeAuthIntent } from './authIntent';

/**
 * Leaving the `(auth)` screens without an account abandons the stored account intent, so a
 * sign-up started and given up never resumes a Premium purchase or a plan hours later from
 * another entry. The exception is a sign-up that reached "check your mailbox": the
 * confirmation link can arrive later through `auth/callback`, and it must still find the intent.
 */
export function shouldClearAuthIntentOnAuthExit(input: {
  hasAccount: boolean;
  awaitingEmailConfirmation: boolean;
}): boolean {
  return !input.hasAccount && !input.awaitingEmailConfirmation;
}

let awaitingEmailConfirmation = false;

/** Called by the sign-up screen when it shows the "check your mailbox" state. */
export function markAwaitingEmailConfirmation() {
  awaitingEmailConfirmation = true;
}

/**
 * Runs when the user leaves the `(auth)` group. Clears the intent unless an account exists or
 * the sign-up awaits its confirmation e-mail. Returns whether the intent was cleared.
 */
export async function clearAuthIntentIfAbandoned(hasAccount: boolean): Promise<boolean> {
  const awaiting = awaitingEmailConfirmation;
  awaitingEmailConfirmation = false;
  if (!shouldClearAuthIntentOnAuthExit({ hasAccount, awaitingEmailConfirmation: awaiting })) return false;
  await consumeAuthIntent();
  return true;
}

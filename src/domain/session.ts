/** Cached profiles alone never authorize access after moving to server-managed accounts. */
export function canUseAccountSession(
  state: {
    session?: string;
    authStatus: string;
    verifiedAt: number;
    verificationPending?: boolean;
  },
  now = Date.now(),
) {
  return (
    state.authStatus === 'authenticated' &&
    !state.verificationPending &&
    !!state.session &&
    state.verifiedAt > 0 &&
    now - state.verifiedAt >= 0 &&
    now - state.verifiedAt <= 30000
  );
}

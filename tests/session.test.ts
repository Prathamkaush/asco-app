import test from 'node:test';
import assert from 'node:assert/strict';
import { canUseAccountSession } from '../src/domain/session';
test('cached demo sessions cannot authorize backend accounts', () => {
  const now = 100000;
  for (const authStatus of ['guest', 'checking', 'locked'])
    assert.equal(
      canUseAccountSession({ session: 'EMP-001', authStatus, verifiedAt: now }, now),
      false,
    );
  assert.equal(canUseAccountSession({ authStatus: 'authenticated', verifiedAt: now }, now), false);
});
test('verified account access is bounded and locks if verification becomes stale', () => {
  const state = { session: 'EMP-005', authStatus: 'authenticated', verifiedAt: 100000 };
  assert.equal(canUseAccountSession(state, 115000), true);
  assert.equal(canUseAccountSession(state, 130001), false);
  assert.equal(canUseAccountSession({ ...state, verifiedAt: 0 }, 115000), false);
  assert.equal(canUseAccountSession(state, 99999), false);
});

test('foreground revalidation can retain the account while blocking mutations until verification succeeds', () => {
  const session = {
    session: 'EMP-005',
    authStatus: 'authenticated',
    verifiedAt: 100000,
    verificationPending: false,
  };
  assert.equal(canUseAccountSession(session, 110000), true);
  assert.equal(canUseAccountSession({ ...session, verificationPending: true }, 110000), false);
  assert.equal(canUseAccountSession({ ...session, verificationPending: true }, 131000), false);
  assert.equal(
    canUseAccountSession(
      { ...session, authStatus: 'locked', verificationPending: false, verifiedAt: 0 },
      131000,
    ),
    false,
  );
  assert.equal(canUseAccountSession({ ...session, verifiedAt: 132000 }, 132001), true);
  assert.equal(
    canUseAccountSession({ ...session, authStatus: 'guest', session: undefined }, 132001),
    false,
  );
});

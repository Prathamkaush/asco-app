// Historical local-demo fixtures for domain tests. Live login uses services/accounts.ts.
import { Database } from './models';
import { validAccount } from './permissions';
import { assert } from './engine';
export function registeredEmployee(db: Database, mobile: string) {
  assert(/^[6-9]\d{9}$/.test(mobile), 'Enter a valid 10-digit mobile');
  const user = db.employees.find((e) => e.mobile === mobile);
  assert(validAccount(user), 'No active employee found for this mobile');
  return user;
}
export function verifyDemoOtp(db: Database, mobile: string, otp: string, challenge?: string) {
  assert(challenge === mobile, 'Request an OTP first');
  assert(otp === '123456', 'Use demo OTP 123456');
  return registeredEmployee(db, mobile);
}

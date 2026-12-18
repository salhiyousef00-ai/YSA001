import { describe, expect, it } from '@jest/globals';
import { authErrorKey } from './authErrors';

describe('authErrorKey', () => {
  it.each([
    [{ message: 'Error sending magic link email' }, 'email_send_failed'],
    [{ message: 'For security purposes, you can only request this after 42 seconds.' }, 'rate_limited'],
    [{ message: 'x', status: 429 }, 'rate_limited'],
    [{ message: 'Invalid login credentials', code: 'invalid_credentials' }, 'invalid_credentials'],
    [{ message: 'Token has expired or is invalid' }, 'otp_expired'],
    [{ message: 'Unsupported phone provider' }, 'sms_unavailable'],
    [{ message: 'Network request failed' }, 'network'],
    [{ message: 'Something else' }, 'unknown'],
  ])('%j → %s', (e, key) => { expect(authErrorKey(e)).toBe(key); });
});

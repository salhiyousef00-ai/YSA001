/** Traduit les erreurs Supabase Auth (messages en anglais) en clés i18n `errors.*`. */
export function authErrorKey(e: unknown): string {
  const o = (typeof e === 'object' && e ? e : {}) as { message?: string; code?: string; status?: number };
  const msg = (o.message ?? String(e)).toLowerCase();
  const code = (o.code ?? '').toLowerCase();
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || o.status === 429
      || msg.includes('rate limit') || msg.includes('for security purposes')) return 'rate_limited';
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) return 'invalid_credentials';
  if (code === 'otp_expired' || msg.includes('token has expired') || msg.includes('invalid token')) return 'otp_expired';
  if (msg.includes('error sending') || msg.includes('smtp') || msg.includes('magic link')) return 'email_send_failed';
  if (code === 'sms_send_failed' || msg.includes('sms') || msg.includes('phone provider') || msg.includes('unsupported phone')) return 'sms_unavailable';
  if (code === 'validation_failed' && msg.includes('phone')) return 'invalid_phone';
  if (msg.includes('network request failed') || msg.includes('failed to fetch')) return 'network';
  return 'unknown';
}

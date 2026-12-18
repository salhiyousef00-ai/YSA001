import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AuthShell, Segmented } from '@/components/AuthShell';
import { IconInput } from '@/components/IconInput';
import { Banner, Button } from '@/components/ui';
import { currentLocale } from '@/i18n';
import { authErrorKey } from '@/lib/authErrors';
import { supabase } from '@/lib/supabase';
import { colors, font, radius, space } from '@/theme';

type Mode = 'email' | 'phone';

export function normalizePhone(raw: string): string {
  const cleaned = raw.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('00')) return `+${cleaned.slice(2)}`;
  if (cleaned.startsWith('0')) return `+212${cleaned.slice(1)}`; // numéro marocain local
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

export default function SignIn() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('email');
  const [usePassword, setUsePassword] = useState(false);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = mode === 'email' ? /^\S+@\S+\.\S+$/.test(email.trim()) : normalizePhone(phone).length >= 10;
  const withPassword = usePassword && mode === 'email';

  const submit = async () => {
    setLoading(true); setError(null);
    try {
      if (withPassword) {
        const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (e) throw e;
        return; // le Gate redirige
      }
      const data = { locale: currentLocale() };
      const target = mode === 'email' ? email.trim().toLowerCase() : normalizePhone(phone);
      const { error: e } = mode === 'email'
        ? await supabase.auth.signInWithOtp({ email: target, options: { shouldCreateUser: true, data } })
        : await supabase.auth.signInWithOtp({ phone: target, options: { shouldCreateUser: true, data } });
      if (e) throw e;
      router.push({ pathname: '/(auth)/verify', params: { mode, target } });
    } catch (e) {
      setError(t(`errors.${authErrorKey(e)}` as never, { defaultValue: t('errors.unknown') }));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title={t('auth.signInTitle')} subtitle={t('auth.signInSubtitle')}>
      <Segmented<Mode> value={mode} onChange={(m) => { setMode(m); setError(null); if (m === 'phone') setUsePassword(false); }}
        options={[{ value: 'email', label: t('auth.byEmail'), icon: 'mail-outline' }, { value: 'phone', label: t('auth.byPhone'), icon: 'call-outline' }]} />

      {mode === 'email' ? (
        <IconInput label={t('auth.email')} icon="mail-outline" value={email} onChangeText={setEmail} placeholder="nom@exemple.com"
          autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress"
          returnKeyType={withPassword ? 'next' : 'go'} onSubmitEditing={() => { if (!withPassword && valid) void submit(); }} />
      ) : (
        <IconInput label={t('auth.phone')} icon="call-outline" hint={t('auth.phoneHint')} value={phone} onChangeText={setPhone}
          placeholder="+33 6 12 34 56 78" keyboardType="phone-pad" autoComplete="tel" textContentType="telephoneNumber" />
      )}
      {withPassword ? (
        <IconInput label={t('auth.password')} icon="key-outline" secure value={password} onChangeText={setPassword}
          autoComplete="password" textContentType="password" returnKeyType="go"
          onSubmitEditing={() => { if (valid && password.length >= 6) void submit(); }} />
      ) : (
        <View style={styles.hint}>
          <Ionicons name="sparkles-outline" size={18} color={colors.primary} />
          <Text style={[font.small, { color: colors.text, flex: 1 }]}>{t('auth.newAccountHint')}</Text>
        </View>
      )}

      {error ? <Banner tone="danger" icon="alert-circle">{error}</Banner> : null}

      <Button title={withPassword ? t('auth.signIn') : t('auth.sendCode')} icon={withPassword ? 'log-in-outline' : 'arrow-forward'}
        onPress={submit} loading={loading} disabled={!valid || (withPassword && password.length < 6)} />

      {mode === 'email' ? (
        <>
          <View style={styles.or}>
            <View style={styles.line} />
            <Text style={[font.caption, { color: colors.textMuted }]}>{t('auth.or')}</Text>
            <View style={styles.line} />
          </View>
          <Button variant="secondary" icon={usePassword ? 'mail-unread-outline' : 'key-outline'}
            title={usePassword ? t('auth.useOtp') : t('auth.usePassword')}
            onPress={() => { setUsePassword((v) => !v); setError(null); }} />
        </>
      ) : null}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  hint: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.accentSoft, alignItems: 'flex-start' },
  or: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
});

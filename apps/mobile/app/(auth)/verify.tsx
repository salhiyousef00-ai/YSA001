import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AuthShell } from '@/components/AuthShell';
import { Banner, Button } from '@/components/ui';
import { authErrorKey } from '@/lib/authErrors';
import { supabase } from '@/lib/supabase';
import { colors, font, radius, space } from '@/theme';

const RESEND_DELAY = 60;

export default function Verify() {
  const { t } = useTranslation();
  const { mode, target } = useLocalSearchParams<{ mode: 'email' | 'phone'; target: string }>();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [wait, setWait] = useState(RESEND_DELAY);
  const input = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  // Ouvert sans destinataire (lien profond, restauration d'état) : retour à la connexion.
  if (!target || (mode !== 'email' && mode !== 'phone')) return <Redirect href="/(auth)/sign-in" />;

  // Le projet Supabase peut envoyer 6 ou 8 chiffres : on affiche 6 cases, 8 si l'utilisateur en saisit plus.
  const cells = code.length > 6 ? 8 : 6;

  const verify = async (value = code) => {
    setLoading(true); setError(null); setInfo(null);
    const { error: e } = mode === 'phone'
      ? await supabase.auth.verifyOtp({ phone: target, token: value, type: 'sms' })
      : await supabase.auth.verifyOtp({ email: target, token: value, type: 'email' });
    setLoading(false);
    if (e) { setError(t(`errors.${authErrorKey(e) === 'unknown' ? 'otp_expired' : authErrorKey(e)}` as never)); setCode(''); }
    // succès : onAuthStateChange → le Gate redirige vers l'onboarding ou l'accueil
  };

  const resend = async () => {
    setError(null); setInfo(null);
    const { error: e } = mode === 'phone' ? await supabase.auth.signInWithOtp({ phone: target }) : await supabase.auth.signInWithOtp({ email: target });
    if (e) setError(t(`errors.${authErrorKey(e)}` as never, { defaultValue: t('errors.unknown') }));
    else { setInfo(t('auth.codeSent')); setWait(RESEND_DELAY); }
  };

  return (
    <AuthShell backHref="/(auth)/sign-in" title={t('auth.verifyTitle')} subtitle={t('auth.verifySubtitle', { target })}>
      <Pressable onPress={() => input.current?.focus()} accessibilityLabel={t('auth.code')}>
        <View style={styles.cells}>
          {Array.from({ length: cells }, (_, i) => {
            const active = i === code.length || (i === cells - 1 && code.length >= cells);
            return (
              <View key={i} style={[styles.cell, cells === 8 && { width: 36 }, code[i] ? styles.cellFilled : null, active && styles.cellActive]}>
                <Text style={[font.h2, { color: colors.text }]}>{code[i] ?? ''}</Text>
              </View>
            );
          })}
        </View>
        {/* Champ réel, invisible : gère la saisie, le collage et l'auto-remplissage iOS du code */}
        <TextInput ref={input} value={code} autoFocus maxLength={8} keyboardType="number-pad" autoComplete="one-time-code"
          textContentType="oneTimeCode" style={styles.hidden} caretHidden
          onChangeText={(v) => {
            const digits = v.replace(/\D/g, '').slice(0, 8);
            setCode(digits);
            if (digits.length === 6 || digits.length === 8) void verify(digits);
          }} />
      </Pressable>

      {error ? <Banner tone="danger" icon="alert-circle">{error}</Banner> : null}
      {info ? <Banner tone="success" icon="checkmark-circle">{info}</Banner> : null}

      <Button title={t('auth.verify')} icon="shield-checkmark-outline" onPress={() => void verify()} loading={loading} disabled={code.length < 6} />

      <View style={styles.links}>
        <Pressable accessibilityRole="button" disabled={wait > 0} onPress={resend} hitSlop={10}>
          <Text style={[font.small, { fontWeight: '700', color: wait > 0 ? colors.textMuted : colors.primary }]}>
            {wait > 0 ? t('auth.resendIn', { s: wait }) : t('auth.resend')}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/(auth)/sign-in'))} hitSlop={10}>
          <Text style={[font.small, { fontWeight: '700', color: colors.primary }]}>{t('auth.changeTarget')}</Text>
        </Pressable>
      </View>
      {mode === 'email' ? <Text style={[font.caption, { color: colors.textMuted, textAlign: 'center' }]}>{t('auth.checkSpam')}</Text> : null}
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  cells: { flexDirection: 'row', justifyContent: 'center', gap: space.sm },
  cell: { width: 46, height: 56, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.border,
    backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  cellFilled: { borderColor: colors.primary },
  cellActive: { borderColor: colors.primary, borderWidth: 2, backgroundColor: colors.primarySoft },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
  links: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md, paddingHorizontal: space.xs },
});

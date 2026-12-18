import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { I18nManager, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Motif, Row } from './ui';
import { colors, font, radius, shadow, space } from '@/theme';

/** Mise en page des écrans d'authentification : bandeau de marque + feuille blanche + pied rassurant. */
export function AuthShell({ title, subtitle, children, back = true, backHref = '/(auth)/welcome' }: {
  title: string; subtitle?: ReactNode; children: ReactNode; back?: boolean;
  /** Écran de repli quand il n'y a pas d'historique (app ouverte directement sur cet écran). */
  backHref?: string;
}) {
  const { t } = useTranslation();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.primary }} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: colors.bg }}
          contentContainerStyle={{ flexGrow: 1, backgroundColor: colors.bg }}>
          <View style={styles.band}>
            <Motif size={260} style={{ position: 'absolute', top: -90, end: -80 }} />
            <Motif size={120} style={{ position: 'absolute', bottom: -30, start: -30 }} opacity={0.06} />
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              {back ? (
                <Pressable accessibilityRole="button" accessibilityLabel={t('common.back')}
                  onPress={() => (router.canGoBack() ? router.back() : router.replace(backHref as never))}
                  hitSlop={10} style={styles.back}>
                  <Ionicons name={I18nManager.isRTL ? 'chevron-forward' : 'chevron-back'} size={22} color={colors.onPrimary} />
                </Pressable>
              ) : <View style={{ width: 40 }} />}
              <View style={styles.logo}><Text style={styles.logoText}>W</Text></View>
              <View style={{ width: 40 }} />
            </Row>
            <View style={{ gap: space.xs, marginTop: space.lg }}>
              <Text accessibilityRole="header" style={[font.title, { color: colors.onPrimary }]}>{title}</Text>
              {subtitle ? <Text style={[font.body, { color: 'rgba(255,255,255,0.85)' }]}>{subtitle}</Text> : null}
            </View>
          </View>
          <View style={styles.sheet}>{children}</View>
          <Row gap={6} style={styles.footer}>
            <Ionicons name="lock-closed" size={14} color={colors.textMuted} />
            <Text style={[font.caption, { color: colors.textMuted }]}>{t('auth.secureFooter')}</Text>
          </Row>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Contrôle segmenté accessible (2 à 3 options). */
export function Segmented<T extends string>({ value, options, onChange }: {
  value: T; options: { value: T; label: string; icon?: keyof typeof Ionicons.glyphMap }[]; onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segment} accessibilityRole="tablist">
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: sel }} onPress={() => onChange(o.value)}
            style={[styles.segmentItem, sel && styles.segmentSel]}>
            {o.icon ? <Ionicons name={o.icon} size={16} color={sel ? colors.primary : colors.textMuted} /> : null}
            <Text style={[font.small, { fontWeight: '700', color: sel ? colors.primary : colors.textMuted }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.primary, paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xxl + space.xl, overflow: 'hidden' },
  back: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  logo: { width: 48, height: 48, borderRadius: 16, backgroundColor: colors.onPrimary, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: colors.primary, fontSize: 24, fontWeight: '900' },
  sheet: { marginTop: -(space.xxl), marginHorizontal: space.lg, backgroundColor: colors.surface, borderRadius: radius.xl,
    padding: space.xl, gap: space.lg, ...shadow.card },
  footer: { justifyContent: 'center', paddingVertical: space.xl, paddingHorizontal: space.lg },
  segment: { flexDirection: 'row', backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 4, gap: 4 },
  segmentItem: { flex: 1, flexDirection: 'row', gap: 6, minHeight: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  segmentSel: { backgroundColor: colors.surface, ...shadow.card },
});

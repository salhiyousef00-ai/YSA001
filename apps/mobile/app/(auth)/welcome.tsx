import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Body, Button, Card, Motif, Row, Screen } from '@/components/ui';
import { LanguagePicker } from '@/components/LanguagePicker';
import { colors, font, radius, shadow, space } from '@/theme';
import type { IconName } from '@/components/ui';

export default function Welcome() {
  const { t } = useTranslation();
  const items: { icon: IconName; text: string }[] = [
    { icon: 'shield-checkmark', text: t('auth.trustVerified') },
    { icon: 'camera', text: t('auth.trustProofs') },
    { icon: 'lock-closed', text: t('auth.trustEscrow') },
  ];
  return (
    <Screen edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.hero}>
        <Motif size={280} style={{ position: 'absolute', top: -90, end: -80 }} />
        <Motif size={140} style={{ position: 'absolute', bottom: -50, start: -40 }} opacity={0.07} />
        <View style={styles.logo}>
          <Motif size={52} opacity={0.35} color={colors.accent} style={{ position: 'absolute' }} />
          <Text style={styles.logoText}>W</Text>
        </View>
        <Text style={styles.brand}>WASLA</Text>
        <Text accessibilityRole="header" style={[font.title, { color: colors.onPrimary, fontSize: 32, lineHeight: 38 }]}>{t('auth.welcomeTitle')}</Text>
        <Text style={[font.body, { color: 'rgba(255,255,255,0.85)' }]}>{t('auth.welcomeSubtitle')}</Text>
      </View>
      <Card style={{ gap: space.lg }}>
        {items.map((i) => (
          <Row key={i.icon} gap={space.md} style={{ flexWrap: 'nowrap' }}>
            <View style={styles.icon}><Ionicons name={i.icon} size={22} color={colors.primary} /></View>
            <Body style={{ flex: 1 }}>{i.text}</Body>
          </Row>
        ))}
      </Card>
      <Button title={t('auth.getStarted')} icon="arrow-forward" onPress={() => router.push('/(auth)/sign-in')} />
      <LanguagePicker />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, paddingTop: space.xxl, gap: space.md, overflow: 'hidden', ...shadow.raised },
  logo: { width: 64, height: 64, borderRadius: 20, backgroundColor: colors.onPrimary, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: colors.primary, fontSize: 32, fontWeight: '900' },
  brand: { color: colors.accentSoft, fontSize: 13, fontWeight: '800', letterSpacing: 4 },
  icon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});

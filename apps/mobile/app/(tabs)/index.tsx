import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Mission } from '@wasla/shared';
import { Banner, Body, Button, Card, Empty, ErrorState, H2, Hero, Money, Row, Screen, Stat, type IconName } from '@/components/ui';
import { MissionStatusPill } from '@/components/status';
import { must, useAsync } from '@/hooks/useAsync';
import { supabase } from '@/lib/supabase';
import { useMe } from '@/providers/AuthProvider';
import { useRefData } from '@/providers/RefDataProvider';
import { colors, font, radius, space } from '@/theme';

export default function Home() {
  const { t } = useTranslation();
  const { uid, profile, providerProfile, signOut } = useMe();
  const { serviceName, serviceIcon } = useRefData();
  const isProvider = profile.role === 'provider';

  const { data: missions, loading, error, reload } = useAsync(() => must(
    supabase.from('missions').select('*').or(`client_id.eq.${uid},provider_id.eq.${uid}`)
      .in('status', ['in_progress', 'disputed', 'completed']).order('created_at', { ascending: false }).limit(20),
  ) as Promise<Mission[]>, [uid]);
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));

  if (profile.role === 'admin') {
    return <Screen><Banner>{t('auth.adminUseWeb')}</Banner><Button title={t('auth.signOut')} onPress={signOut} /></Screen>;
  }

  const active = (missions ?? []).filter((m) => m.status !== 'completed');
  const done = (missions ?? []).filter((m) => m.status === 'completed');
  const firstName = (profile.full_name ?? '').split(' ')[0] ?? '';
  const vs = providerProfile?.verification_status;

  return (
    <Screen refreshing={loading} onRefresh={reload} edges={['top', 'left', 'right']}>
      <Hero title={t('home.hello', { name: firstName })} subtitle={isProvider ? t('home.heroProvider') : t('home.heroClient')}>
        {!isProvider ? (
          <Button variant="light" icon="add-circle" title={t('home.newRequest')} onPress={() => router.push('/request/new')}
            style={{ alignSelf: 'flex-start' }} />
        ) : null}
      </Hero>
      <Row gap={space.md} style={{ flexWrap: 'nowrap' }}>
        <Stat icon="flash" label={t('home.statActive')} value={active.length} />
        <Stat icon="checkmark-done" tone="success" label={t('home.statDone')} value={done.length} />
      </Row>
      {profile.is_suspended ? <Banner tone="danger" icon="ban">{t('home.suspendedBanner')}</Banner> : null}
      {isProvider && vs && vs !== 'verified' ? (
        <Banner tone={vs === 'pending' ? 'warning' : 'danger'} icon="shield-outline"
          action={<Button variant="secondary" title={t('home.verifyCta')} onPress={() => router.push('/verification')} style={{ alignSelf: 'flex-start' }} />}>
          {vs === 'rejected' ? t('home.rejectedBanner', { reason: providerProfile?.rejection_reason ?? '' })
            : vs === 'suspended' ? t('home.suspendedBanner') : `${t('home.verifyBanner')} ${t('home.pendingBanner')}`}
        </Banner>
      ) : null}
      <H2>{t('home.activeMissions')}</H2>
      {error ? <ErrorState onRetry={reload} /> : null}
      {!loading && active.length === 0 ? (
        <Card><Empty icon="briefcase-outline" text={isProvider ? t('home.providerNoMissions') : t('home.noMissions')} /></Card>
      ) : null}
      {active.map((m) => <MissionCard key={m.id} m={m} serviceName={serviceName(m.service_id)} icon={serviceIcon(m.service_id) as IconName} />)}
      {done.length > 0 ? (
        <>
          <H2>{t('status.mission.completed')}</H2>
          {done.map((m) => <MissionCard key={m.id} m={m} serviceName={serviceName(m.service_id)} icon={serviceIcon(m.service_id) as IconName} />)}
        </>
      ) : null}
    </Screen>
  );
}

function MissionCard({ m, serviceName, icon }: { m: Mission; serviceName: string; icon: IconName }) {
  const disputed = m.status === 'disputed';
  return (
    <Card onPress={() => router.push(`/mission/${m.id}`)} accessibilityLabel={m.title}
      style={disputed ? { borderStartWidth: 4, borderStartColor: colors.danger } : undefined}>
      <Row gap={space.md} style={{ flexWrap: 'nowrap' }}>
        <View style={[styles.tile, disputed && { backgroundColor: colors.dangerSoft }]}>
          <Ionicons name={icon} size={24} color={disputed ? colors.danger : colors.primary} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[font.h3, { color: colors.text }]} numberOfLines={1}>{m.title}</Text>
          <Body muted small>{serviceName}</Body>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
      </Row>
      <Row style={{ justifyContent: 'space-between', marginTop: space.xs }}>
        <MissionStatusPill status={m.status} />
        <Money cents={m.total_cents} size="h3" />
      </Row>
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});

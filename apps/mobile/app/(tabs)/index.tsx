import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Milestone, Mission, Transaction } from '@wasla/shared';
import { Avatar, Banner, Body, Button, Card, Empty, ErrorState, H2, Money, Motif, Row, Screen, type IconName } from '@/components/ui';
import { MissionStatusPill } from '@/components/status';
import { must, useAsync } from '@/hooks/useAsync';
import { homeTasks, missionProgress, type HomeTask } from '@/lib/homeTasks';
import { supabase } from '@/lib/supabase';
import { summarize } from '@/lib/wallet';
import { useMe } from '@/providers/AuthProvider';
import { useLocalized, useRefData } from '@/providers/RefDataProvider';
import { colors, font, radius, shadow, space, toneColors, type Tone } from '@/theme';

export default function Home() {
  const { t } = useTranslation();
  const { uid, profile, providerProfile, signOut } = useMe();
  const { services, serviceName, serviceIcon } = useRefData();
  const loc = useLocalized();
  const isProvider = profile.role === 'provider';
  const role = isProvider ? 'provider' : 'client';

  const { data, loading, error, reload } = useAsync(async () => {
    const missions = await must(
      supabase.from('missions').select('*').or(`client_id.eq.${uid},provider_id.eq.${uid}`)
        .in('status', ['in_progress', 'disputed', 'completed']).order('created_at', { ascending: false }).limit(20),
    ) as Mission[];
    const ids = missions.map((m) => m.id);
    const [milestones, txs] = ids.length ? await Promise.all([
      must(supabase.from('milestones').select('*').in('mission_id', ids)) as Promise<Milestone[]>,
      must(supabase.from('transactions').select('type, amount_cents').in('mission_id', ids)) as Promise<Transaction[]>,
    ]) : [[], []];
    return { missions, milestones, txs };
  }, [uid]);
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));

  if (profile.role === 'admin') {
    return <Screen><Banner>{t('auth.adminUseWeb')}</Banner><Button title={t('auth.signOut')} onPress={signOut} /></Screen>;
  }

  const missions = data?.missions ?? [];
  const milestones = data?.milestones ?? [];
  const active = missions.filter((m) => m.status !== 'completed');
  const done = missions.filter((m) => m.status === 'completed');
  const tasks = homeTasks(role, missions, milestones);
  const wallet = summarize(data?.txs ?? [], role);
  const firstName = (profile.full_name ?? '').split(' ')[0] ?? '';
  const vs = providerProfile?.verification_status;

  return (
    <Screen refreshing={loading} onRefresh={reload} edges={['top', 'left', 'right']}>
      {/* En-tête : salutation + chiffre clé de confiance */}
      <View style={styles.hero}>
        <Motif size={240} style={{ position: 'absolute', top: -80, end: -70 }} />
        <Motif size={120} style={{ position: 'absolute', bottom: -50, end: 100 }} opacity={0.06} />
        <Row gap={space.md} style={{ flexWrap: 'nowrap' }}>
          <Avatar name={profile.full_name} size={48} light />
          <View style={{ flex: 1 }}>
            <Text accessibilityRole="header" style={[font.h2, { color: colors.onPrimary }]} numberOfLines={1}>
              {t('home.hello', { name: firstName })}
            </Text>
            <Text style={[font.small, { color: 'rgba(255,255,255,0.8)' }]} numberOfLines={2}>
              {isProvider ? t('home.heroProvider') : t('home.heroClient')}
            </Text>
          </View>
        </Row>
        <View style={styles.heroAmount}>
          <View style={{ flex: 1 }}>
            <Text style={[font.caption, styles.heroLabel]}>{isProvider ? t('home.earnedHero') : t('home.inEscrowHero')}</Text>
            <Money cents={isProvider ? wallet.net : wallet.inEscrow} size="amount" color={colors.onPrimary} />
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t('tabs.wallet')} onPress={() => router.push('/wallet')}
            style={({ pressed }) => [styles.heroLink, pressed && { opacity: 0.7 }]} hitSlop={8}>
            <Ionicons name="wallet-outline" size={22} color={colors.onPrimary} />
          </Pressable>
        </View>
        {!isProvider ? (
          <Row gap={6}>
            <Ionicons name="lock-closed" size={14} color="rgba(255,255,255,0.8)" />
            <Text style={[font.caption, { color: 'rgba(255,255,255,0.85)' }]}>{t('home.trustLine')}</Text>
          </Row>
        ) : null}
      </View>

      {profile.is_suspended ? <Banner tone="danger" icon="ban">{t('home.suspendedBanner')}</Banner> : null}
      {isProvider && vs && vs !== 'verified' ? (
        <Banner tone={vs === 'pending' ? 'warning' : 'danger'} icon="shield-outline"
          action={<Button variant="secondary" title={t('home.verifyCta')} onPress={() => router.push('/verification')} style={{ alignSelf: 'flex-start' }} />}>
          {vs === 'rejected' ? t('home.rejectedBanner', { reason: providerProfile?.rejection_reason ?? '' })
            : vs === 'suspended' ? t('home.suspendedBanner') : `${t('home.verifyBanner')} ${t('home.pendingBanner')}`}
        </Banner>
      ) : null}

      {/* Raccourcis services (client) */}
      {!isProvider && services.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <H2>{t('home.startTitle')}</H2>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingEnd: space.lg }}>
            {services.map((s) => (
              <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={loc(s, 'name')}
                onPress={() => router.push({ pathname: '/request/new', params: { service: s.id } })}
                style={({ pressed }) => [styles.serviceTile, pressed && { backgroundColor: colors.surfaceAlt }]}>
                <View style={styles.serviceIcon}><Ionicons name={serviceIcon(s.id) as IconName} size={24} color={colors.primary} /></View>
                <Text style={[font.small, { color: colors.text, fontWeight: '700' }]} numberOfLines={2}>{loc(s, 'name')}</Text>
                <Text style={[font.caption, { color: colors.primary, fontWeight: '600', marginTop: 'auto' }]} numberOfLines={1}>
                  {t('home.newRequest')} ›
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* À faire */}
      {missions.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <H2>{t('home.todo')}{tasks.length ? ` · ${tasks.length}` : ''}</H2>
          {tasks.length === 0 ? (
            <Card>
              <Row gap={space.md} style={{ flexWrap: 'nowrap' }}>
                <View style={[styles.taskIcon, { backgroundColor: colors.successSoft }]}>
                  <Ionicons name="checkmark-circle" size={22} color={colors.success} />
                </View>
                <Body muted small style={{ flex: 1 }}>{t('home.todoEmpty')}</Body>
              </Row>
            </Card>
          ) : tasks.slice(0, 4).map((task) => <TaskRow key={`${task.kind}-${task.milestone.id}`} task={task} />)}
        </View>
      ) : null}

      {/* Missions en cours */}
      <H2>{t('home.activeMissions')}</H2>
      {error ? <ErrorState onRetry={reload} /> : null}
      {!loading && active.length === 0 ? (
        <Card>
          <Empty icon="briefcase-outline" text={isProvider ? t('home.providerNoMissions') : t('home.noMissions')} />
          {isProvider ? <Button variant="secondary" icon="search" title={t('tabs.jobs')} onPress={() => router.push('/jobs')} /> : null}
        </Card>
      ) : null}
      {active.map((m) => (
        <MissionCard key={m.id} m={m} serviceName={serviceName(m.service_id)} icon={serviceIcon(m.service_id) as IconName}
          progress={missionProgress(m.id, milestones)} />
      ))}

      {done.length > 0 ? (
        <>
          <H2>{t('home.recentDone')}</H2>
          {done.slice(0, 3).map((m) => (
            <MissionCard key={m.id} m={m} serviceName={serviceName(m.service_id)} icon={serviceIcon(m.service_id) as IconName}
              progress={missionProgress(m.id, milestones)} />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

const TASK_STYLE: Record<HomeTask['kind'], { icon: IconName; tone: Tone; label: string }> = {
  validate: { icon: 'document-text', tone: 'warning', label: 'home.todoValidate' },
  fund: { icon: 'lock-closed', tone: 'info', label: 'home.todoFund' },
  report: { icon: 'camera', tone: 'primary', label: 'home.todoReport' },
  dispute: { icon: 'alert-circle', tone: 'danger', label: 'home.todoDispute' },
};

function TaskRow({ task }: { task: HomeTask }) {
  const { t } = useTranslation();
  const s = TASK_STYLE[task.kind];
  const c = toneColors[s.tone];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${t(s.label as never)} — ${task.mission.title}`}
      onPress={() => router.push(`/mission/${task.mission.id}`)}
      style={({ pressed }) => [styles.task, pressed && { backgroundColor: colors.surfaceAlt }]}>
      <View style={[styles.taskIcon, { backgroundColor: c.bg }]}><Ionicons name={s.icon} size={20} color={c.fg} /></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[font.small, { color: c.fg, fontWeight: '700' }]}>{t(s.label as never)}</Text>
        <Text style={[font.body, { color: colors.text }]} numberOfLines={1}>{task.milestone.title}</Text>
        <Text style={[font.caption, { color: colors.textMuted }]} numberOfLines={1}>{task.mission.title}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Money cents={task.milestone.amount_cents} />
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </View>
    </Pressable>
  );
}

function MissionCard({ m, serviceName, icon, progress }: {
  m: Mission; serviceName: string; icon: IconName; progress: { done: number; total: number };
}) {
  const { t } = useTranslation();
  const disputed = m.status === 'disputed';
  const pct = progress.total ? progress.done / progress.total : 0;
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
        <MissionStatusPill status={m.status} />
      </Row>
      {progress.total > 0 ? (
        <View style={{ gap: 6, marginTop: space.xs }}>
          <View style={styles.track} accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: progress.total, now: progress.done }}>
            <View style={[styles.fill, { width: `${Math.round(pct * 100)}%` }, m.status === 'completed' && { backgroundColor: colors.success }]} />
          </View>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={[font.caption, { color: colors.textMuted }]}>{t('home.progress', progress)}</Text>
            <Money cents={m.total_cents} />
          </Row>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, gap: space.lg, overflow: 'hidden', ...shadow.raised },
  heroAmount: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md, paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.25)' },
  heroLabel: { color: 'rgba(255,255,255,0.75)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  heroLink: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  serviceTile: { width: 150, padding: space.lg, gap: space.sm, borderRadius: radius.lg, backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadow.card },
  serviceIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  task: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg,
    backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadow.card },
  taskIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tile: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
});

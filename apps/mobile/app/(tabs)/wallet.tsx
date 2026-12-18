import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Mission, Transaction } from '@wasla/shared';
import { Banner, Body, Divider, Empty, ErrorState, HighlightCard, IconTile, ListItem, Money, PageHeader, Row, Screen, SectionCard, type IconName } from '@/components/ui';
import { must, useAsync } from '@/hooks/useAsync';
import { fmtDateTime } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { summarize } from '@/lib/wallet';
import { useMe } from '@/providers/AuthProvider';
import { colors, space, type Tone } from '@/theme';

const TX_STYLE: Record<Transaction['type'], { icon: IconName; tone: Tone }> = {
  deposit: { icon: 'lock-closed', tone: 'info' },
  release: { icon: 'arrow-up-circle', tone: 'success' },
  commission: { icon: 'pricetag', tone: 'neutral' },
  refund: { icon: 'arrow-undo', tone: 'warning' },
};

export default function WalletTab() {
  const { t } = useTranslation();
  const { profile } = useMe();
  const role = profile.role === 'provider' ? 'provider' : 'client';
  const { data, loading, error, reload } = useAsync(async () => {
    // La RLS limite aux missions dont je suis participant
    const txs = await must(supabase.from('transactions').select('*').order('created_at', { ascending: false }).limit(200)) as Transaction[];
    const missions = await must(supabase.from('missions').select('id, title')) as Pick<Mission, 'id' | 'title'>[];
    return { txs, titles: Object.fromEntries(missions.map((m) => [m.id, m.title])) as Record<string, string> };
  }, []);
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));

  const visible = (data?.txs ?? []).filter((x) => role === 'client' || x.type !== 'commission');
  const s = summarize(data?.txs ?? [], role);
  const light = { color: 'rgba(255,255,255,0.8)' };

  return (
    <Screen refreshing={loading} onRefresh={reload} edges={['top', 'left', 'right']}>
      <PageHeader title={t('wallet.title')} subtitle={t('pages.walletSub')} />
      <HighlightCard>
        <Row gap={6}><Ionicons name="lock-closed" size={14} color={colors.accentSoft} /><Body small style={{ color: colors.accentSoft }}>{t('wallet.inEscrow')}</Body></Row>
        <Money cents={s.inEscrow} size="amount" color={colors.onPrimary} />
        <Row gap={space.xl} style={{ marginTop: space.sm }}>
          <View>
            <Body small style={light}>{role === 'provider' ? t('wallet.earned') : t('wallet.released')}</Body>
            <Money cents={role === 'provider' ? s.net : s.released} size="h3" color={colors.onPrimary} />
          </View>
          {s.refunded ? (
            <View>
              <Body small style={light}>{t('wallet.refunded')}</Body>
              <Money cents={s.refunded} size="h3" color={colors.onPrimary} />
            </View>
          ) : null}
        </Row>
      </HighlightCard>
      <Banner tone="info" icon="flask-outline">{t('wallet.simulated')}</Banner>
      {error ? <ErrorState onRetry={reload} /> : null}
      <SectionCard title={t('wallet.history')} icon="receipt-outline">
        {!loading && visible.length === 0 ? <Empty icon="receipt-outline" text={t('wallet.none')} /> : null}
        {visible.map((x, i) => {
          const st = TX_STYLE[x.type];
          return (
            <View key={x.id}>
              {i > 0 ? <Divider /> : null}
              <ListItem title={t(`wallet.tx.${x.type}`)}
                subtitle={`${data?.titles[x.mission_id] ?? ''} · ${fmtDateTime(x.created_at)}`}
                right={<Row gap={space.md} style={{ flexWrap: 'nowrap' }}><IconTile icon={st.icon} tone={st.tone} size={32} /><Money cents={x.amount_cents} /></Row>}
                onPress={() => router.push(`/mission/${x.mission_id}`)} />
            </View>
          );
        })}
      </SectionCard>
    </Screen>
  );
}

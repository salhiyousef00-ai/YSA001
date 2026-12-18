import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { ServiceRequest } from '@wasla/shared';
import { Body, Button, Card, Empty, ErrorState, ItemCard, Money, PageHeader, Pill, Row, Screen, type IconName } from '@/components/ui';
import { MissionStatusPill } from '@/components/status';
import { must, useAsync } from '@/hooks/useAsync';
import { fmtDate } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useMe } from '@/providers/AuthProvider';
import { useRefData } from '@/providers/RefDataProvider';
import { colors } from '@/theme';

export default function RequestsTab() {
  const { t } = useTranslation();
  const { uid } = useMe();
  const { serviceName, serviceIcon, cityName } = useRefData();
  const { data, loading, error, reload } = useAsync(() => must(
    supabase.from('requests').select('*, quotes(count)').eq('client_id', uid).order('created_at', { ascending: false }),
  ) as Promise<(ServiceRequest & { quotes: { count: number }[] })[]>, [uid]);
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));

  return (
    <Screen refreshing={loading} onRefresh={reload} edges={['top', 'left', 'right']}>
      <PageHeader title={t('tabs.requests')} subtitle={t('pages.requestsSub')}
        action={<Button icon="add-circle" title={t('request.new')} onPress={() => router.push('/request/new')} style={{ alignSelf: 'flex-start' }} />} />
      {error ? <ErrorState onRetry={reload} /> : null}
      {!loading && (data ?? []).length === 0 ? <Card><Empty icon="document-text-outline" text={t('home.noMissions')} /></Card> : null}
      {(data ?? []).map((r) => {
        const open = ['open', 'quoted'].includes(r.status);
        const n = r.quotes[0]?.count ?? 0;
        return (
          <ItemCard key={r.id} icon={serviceIcon(r.service_id) as IconName} title={r.title}
            subtitle={`${serviceName(r.service_id)} · ${cityName(r.city_id)}`} onPress={() => router.push(`/request/${r.id}`)}
            footer={<>
              <Row>
                <MissionStatusPill status={r.status} />
                {open ? <Pill tone={n ? 'success' : 'neutral'} icon="pricetags-outline" label={t('pages.quotesCount', { count: n })} /> : null}
              </Row>
              <Row gap={4}>
                <Ionicons name="calendar-outline" size={14} color={colors.textMuted} /><Body muted small>{fmtDate(r.created_at)}</Body>
                {r.budget_cents ? <Money cents={r.budget_cents} muted /> : null}
              </Row>
            </>} />
        );
      })}
    </Screen>
  );
}

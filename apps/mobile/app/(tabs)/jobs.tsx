import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { Quote, ServiceRequest } from '@wasla/shared';
import { Banner, Body, Button, Card, Empty, ErrorState, ItemCard, Money, PageHeader, Row, Screen, type IconName } from '@/components/ui';
import { QuoteStatusPill } from '@/components/status';
import { must, useAsync } from '@/hooks/useAsync';
import { fmtDate } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useMe } from '@/providers/AuthProvider';
import { useRefData } from '@/providers/RefDataProvider';
import { colors } from '@/theme';

export default function JobsTab() {
  const { t } = useTranslation();
  const { uid, providerProfile } = useMe();
  const { serviceName, serviceIcon, cityName } = useRefData();
  const verified = providerProfile?.verification_status === 'verified';

  const { data, loading, error, reload } = useAsync(async () => {
    // La RLS ne renvoie que les demandes ouvertes de mes villes/services (si je suis vérifié) et celles où j'ai fait un devis.
    const [requests, quotes] = await Promise.all([
      must(supabase.from('requests').select('*').in('status', ['open', 'quoted']).order('created_at', { ascending: false })) as Promise<ServiceRequest[]>,
      must(supabase.from('quotes').select('*').eq('provider_id', uid)) as Promise<Quote[]>,
    ]);
    return { requests, quotes };
  }, [uid]);
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));

  const quoteFor = (rid: string) => data?.quotes.find((q) => q.request_id === rid);

  return (
    <Screen refreshing={loading} onRefresh={reload} edges={['top', 'left', 'right']}>
      <PageHeader title={t('request.available')} subtitle={t('pages.jobsSub')} />
      {!verified ? (
        <Banner tone="warning" icon="shield-outline"
          action={<Button variant="secondary" title={t('home.verifyCta')} onPress={() => router.push('/verification')} style={{ alignSelf: 'flex-start' }} />}>
          {t('home.verifyBanner')}
        </Banner>
      ) : null}
      {error ? <ErrorState onRetry={reload} /> : null}
      {!loading && (data?.requests ?? []).length === 0 ? <Card><Empty icon="search-outline" text={t('request.noAvailable')} /></Card> : null}
      {(data?.requests ?? []).map((r) => {
        const q = quoteFor(r.id);
        return (
          <ItemCard key={r.id} icon={serviceIcon(r.service_id) as IconName} title={r.title}
            subtitle={serviceName(r.service_id)} onPress={() => router.push(`/request/${r.id}`)}
            footer={<>
              <Row gap={4}><Ionicons name="location-outline" size={14} color={colors.textMuted} /><Body muted small>{cityName(r.city_id)}</Body>
                <Ionicons name="calendar-outline" size={14} color={colors.textMuted} style={{ marginStart: 8 }} /><Body muted small>{fmtDate(r.start_date ?? r.created_at)}</Body></Row>
              <Row>{q ? <QuoteStatusPill status={q.status} /> : null}{r.budget_cents ? <Money cents={r.budget_cents} size="h3" /> : null}</Row>
            </>}>
            {r.description ? <Body small muted>{r.description.length > 160 ? `${r.description.slice(0, 160)}…` : r.description}</Body> : null}
          </ItemCard>
        );
      })}
    </Screen>
  );
}

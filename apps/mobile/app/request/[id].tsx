import { Image } from 'expo-image';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { PublicProviderProfile, Quote, ServiceRequest } from '@wasla/shared';
import { Avatar, Banner, Body, Button, Card, Divider, Empty, ErrorState, H2, HighlightCard, IconTile, Loading, Money, Row, Screen, SectionCard, type IconName } from '@/components/ui';
import { MissionStatusPill, QuoteStatusPill } from '@/components/status';
import { ProviderBadges } from '@/components/Badges';
import { Stars } from '@/components/Stars';
import { must, useAsync } from '@/hooks/useAsync';
import { fmtDate } from '@/lib/format';
import { signedUrls } from '@/lib/storage';
import { errorKey, supabase } from '@/lib/supabase';
import { confirmDialog } from '@/lib/dialog';
import { useMe } from '@/providers/AuthProvider';
import { useRefData } from '@/providers/RefDataProvider';
import { Text } from 'react-native';
import { colors, font, radius, space } from '@/theme';

export default function RequestDetail() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { uid, profile } = useMe();
  const { serviceName, serviceIcon, cityName } = useRefData();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isClient = profile.role === 'client';

  const { data, loading, error: loadError, reload } = useAsync(async () => {
    const request = await must(supabase.from('requests').select('*').eq('id', id).single()) as ServiceRequest;
    const [quotes, photos, mission] = await Promise.all([
      must(supabase.from('quotes').select('*').eq('request_id', id).order('total_cents')) as Promise<Quote[]>,
      must(supabase.from('request_photos').select('storage_path').eq('request_id', id)) as Promise<{ storage_path: string }[]>,
      supabase.from('missions').select('id').eq('request_id', id).maybeSingle(),
    ]);
    const providerIds = quotes.map((q) => q.provider_id);
    const providers = providerIds.length
      ? await must(supabase.from('public_provider_profiles').select('*').in('user_id', providerIds)) as PublicProviderProfile[] : [];
    const urls = await signedUrls('request-photos', photos.map((p) => p.storage_path));
    return { request, quotes, providers, photoUrls: Object.values(urls), missionId: (mission.data as { id: string } | null)?.id ?? null };
  }, [id]);
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));

  if (loading && !data) return <Loading />;
  if (loadError || !data) return <ErrorState onRetry={reload} />;
  const { request: r, quotes, providers, photoUrls, missionId } = data;
  const myQuote = quotes.find((q) => q.provider_id === uid);

  const run = async (key: string, fn: () => PromiseLike<{ error: unknown; data?: unknown }>, after?: (d: unknown) => void) => {
    setBusy(key); setError(null);
    const { error: e, data: d } = await fn();
    setBusy(null);
    if (e) { setError(t(`errors.${errorKey(e)}` as never, { defaultValue: t('errors.unknown') })); return; }
    after ? after(d) : await reload();
  };

  const accept = (q: Quote) => confirmDialog({
    title: t('request.accept'), message: t('request.acceptConfirm'), confirmLabel: t('common.confirm'), cancelLabel: t('common.cancel'),
    onConfirm: () => void run(q.id, () => supabase.rpc('accept_quote', { p_quote: q.id }),
      (missionIdNew) => router.replace(`/mission/${missionIdNew as string}`)),
  });

  return (
    <Screen refreshing={loading} onRefresh={reload}>
      <Stack.Screen options={{ title: serviceName(r.service_id) }} />
      <HighlightCard>
        <MissionStatusPill status={r.status} />
        <Text accessibilityRole="header" style={[font.title, { color: colors.onPrimary }]}>{r.title}</Text>
        <Body style={{ color: 'rgba(255,255,255,0.85)' }}>{serviceName(r.service_id)} · {cityName(r.city_id)}</Body>
        <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
          <Body small style={{ color: 'rgba(255,255,255,0.8)' }}>{fmtDate(r.start_date)} → {fmtDate(r.end_date)}</Body>
          {r.budget_cents ? <Money cents={r.budget_cents} size="h3" color={colors.onPrimary} /> : null}
        </Row>
      </HighlightCard>
      <Card>
        <Row gap={space.md} style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
          <IconTile icon={serviceIcon(r.service_id) as IconName} />
          <View style={{ flex: 1 }}>{r.description ? <Body>{r.description}</Body> : <Body muted>—</Body>}</View>
        </Row>
        {photoUrls.length ? (
          <Row>{photoUrls.map((u) => <Image key={u} source={{ uri: u }} style={{ width: 96, height: 96, borderRadius: radius.sm }} accessibilityIgnoresInvertColors />)}</Row>
        ) : null}
      </Card>

      {missionId ? <Button icon="arrow-forward" title={t('common.seeDetails')} onPress={() => router.push(`/mission/${missionId}`)} /> : null}
      {error ? <Banner tone="danger">{error}</Banner> : null}

      {isClient ? (
        <>
          {r.status === 'draft' ? <Button title={t('request.publish')} loading={busy === 'publish'}
            onPress={() => void run('publish', () => supabase.rpc('publish_request', { p_request: r.id }))} /> : null}
          {['open', 'quoted'].includes(r.status) || r.status === 'draft' ? (
            <>
              <H2>{t('request.quotes')}</H2>
              {quotes.length === 0 ? <Empty icon="hourglass-outline" text={t('request.noQuotes')} /> : null}
              {quotes.map((q) => {
                const p = providers.find((x) => x.user_id === q.provider_id);
                return (
                  <Card key={q.id}>
                    <Row gap={space.md} style={{ flexWrap: 'nowrap' }}>
                      <Avatar name={p?.full_name} size={48} />
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[font.h3, { color: colors.text }]}>{p?.full_name ?? '—'}</Text>
                        {p ? <Row gap={4}><Stars value={Number(p.rating_avg ?? 0)} /><Body muted small>({p.rating_count})</Body></Row> : null}
                      </View>
                      <QuoteStatusPill status={q.status} />
                    </Row>
                    {p ? <ProviderBadges p={p} /> : null}
                    {q.message ? <Body>{q.message}</Body> : null}
                    <Divider />
                    {q.proposed_milestones.map((m, i) => (
                      <Row key={i} gap={space.md} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                        <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={[font.caption, { color: colors.primary, fontWeight: '700' }]}>{i + 1}</Text>
                        </View>
                        <Body small style={{ flex: 1 }}>{m.title}</Body><Money cents={m.amount_cents} muted />
                      </Row>
                    ))}
                    <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: space.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Body style={{ fontWeight: '700' }}>{t('quote.total')}</Body><Money cents={q.total_cents} size="h3" />
                    </View>
                    <View style={{ gap: space.sm }}>
                      {p ? <Button variant="ghost" title={t('request.viewProfile')} onPress={() => router.push(`/provider/${q.provider_id}`)} /> : null}
                      {q.status === 'pending' && r.status === 'quoted' ? (
                        <Button title={t('request.accept')} loading={busy === q.id} onPress={() => accept(q)} />
                      ) : null}
                    </View>
                  </Card>
                );
              })}
              <Button variant="danger" title={t('request.cancel')} loading={busy === 'cancel'}
                onPress={() => void run('cancel', () => supabase.rpc('cancel_request', { p_request: r.id }))} />
            </>
          ) : null}
        </>
      ) : (
        <>
          {myQuote ? (
            <SectionCard title={t('request.yourQuote')} icon="pricetag-outline" action={<QuoteStatusPill status={myQuote.status} />}>
              <Money cents={myQuote.total_cents} size="amount" />
              {myQuote.status === 'pending' ? (
                <Button variant="danger" title={t('quote.withdraw')} loading={busy === 'withdraw'}
                  onPress={() => void run('withdraw', () => supabase.rpc('withdraw_quote', { p_quote: myQuote.id }))} />
              ) : null}
            </SectionCard>
          ) : null}
          {['open', 'quoted'].includes(r.status) && (!myQuote || ['pending', 'withdrawn'].includes(myQuote.status)) ? (
            <Button icon="create-outline" title={t('request.makeQuote')} onPress={() => router.push(`/quote/${r.id}`)} />
          ) : null}
        </>
      )}
    </Screen>
  );
}

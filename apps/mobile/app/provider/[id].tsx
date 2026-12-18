import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { PublicProviderProfile, Review } from '@wasla/shared';
import { formatMAD } from '@wasla/shared';
import { Avatar, Body, Card, Divider, Empty, ErrorState, H2, HighlightCard, Loading, Pill, Row, Screen, SectionCard } from '@/components/ui';
import { Text, View } from 'react-native';
import { colors, font, space } from '@/theme';
import { ProviderBadges } from '@/components/Badges';
import { Stars } from '@/components/Stars';
import { must, useAsync } from '@/hooks/useAsync';
import { supabase } from '@/lib/supabase';
import { useRefData } from '@/providers/RefDataProvider';

export default function ProviderPublicProfile() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { serviceName, cityName } = useRefData();
  const { data, loading, error, reload } = useAsync(async () => {
    const [p, r] = await Promise.all([
      must(supabase.from('public_provider_profiles').select('*').eq('user_id', id).maybeSingle()) as Promise<PublicProviderProfile | null>,
      must(supabase.from('reviews').select('*').eq('provider_id', id).order('created_at', { ascending: false }).limit(20)) as Promise<Review[]>,
    ]);
    return { p, reviews: r };
  }, [id]);

  if (loading && !data) return <Loading />;
  if (error) return <ErrorState onRetry={reload} />;
  const p = data?.p;
  if (!p) return <Screen><Empty icon="shield-outline" text={t('status.verification.pending')} /></Screen>;

  return (
    <Screen onRefresh={reload} refreshing={loading}>
      <Stack.Screen options={{ title: p.full_name ?? '' }} />
      <HighlightCard>
        <Row gap={space.lg} style={{ flexWrap: 'nowrap' }}>
          <Avatar name={p.full_name} size={72} light />
          <View style={{ flex: 1, gap: 4 }}>
            <Text accessibilityRole="header" style={[font.h2, { color: colors.onPrimary }]}>{p.full_name}</Text>
            <Row gap={6}>
              <Stars value={Number(p.rating_avg ?? 0)} />
              <Body small style={{ color: 'rgba(255,255,255,0.85)' }}>{p.rating_avg ? `${Number(p.rating_avg).toFixed(1)} · ${p.rating_count}` : '—'}</Body>
            </Row>
            <Body small style={{ color: colors.accentSoft }}>{t('badges.experience', { count: p.experience_years })}</Body>
          </View>
        </Row>
      </HighlightCard>
      <ProviderBadges p={p} />
      {p.bio ? <Card><Body>{p.bio}</Body></Card> : null}
      <SectionCard title={t('onboarding.servicesOffered')} icon="construct-outline">
        {p.services.map((s) => (
          <Row key={s.service_id} style={{ justifyContent: 'space-between' }}>
            <Body>{serviceName(s.service_id)}</Body>
            {s.indicative_price_cents != null ? (
              <Body muted small>{formatMAD(s.indicative_price_cents)} {t(`onboarding.priceUnit.${s.price_unit as 'mission'}`)}</Body>
            ) : null}
          </Row>
        ))}
        <Divider />
        <Text style={[font.h3, { color: colors.text }]}>{t('onboarding.citiesCovered')}</Text>
        <Row>{p.city_ids.map((c) => <Pill key={c} tone="primary" icon="location-outline" label={cityName(c)} />)}</Row>
      </SectionCard>
      <H2>{t('review.title')}</H2>
      {(data?.reviews ?? []).length === 0 ? <Empty icon="chatbubble-outline" text={t('common.empty')} /> : null}
      {(data?.reviews ?? []).map((r) => (
        <Card key={r.id}>
          <Stars value={r.rating} />
          {r.comment ? <Body>{r.comment}</Body> : null}
          <Body muted small>{new Date(r.created_at).toLocaleDateString()}</Body>
        </Card>
      ))}
    </Screen>
  );
}

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Banner, Body, Button, Card, Chip, Empty, Field, H2, Pill, Row, Screen } from '@/components/ui';
import { must, useAsync } from '@/hooks/useAsync';
import { fmtDate } from '@/lib/format';
import { errorKey, supabase } from '@/lib/supabase';
import { space, type Tone } from '@/theme';

const CATEGORIES = ['service_quality', 'delay_absence', 'behavior', 'off_platform_payment', 'fraud', 'other'] as const;
type Category = (typeof CATEGORIES)[number];
type Status = 'new' | 'in_review' | 'resolved' | 'dismissed';
interface Complaint { id: string; category: Category; description: string; status: Status; admin_note: string | null; created_at: string }
const STATUS_TONE: Record<Status, Tone> = { new: 'info', in_review: 'warning', resolved: 'success', dismissed: 'neutral' };

export default function ComplaintScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [category, setCategory] = useState<Category | null>(null);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // La RLS ne renvoie que MES signalements sur cette mission
  const { data: mine, reload } = useAsync(() => must(
    supabase.from('complaints').select('id, category, description, status, admin_note, created_at').eq('mission_id', id).order('created_at', { ascending: false }),
  ) as Promise<Complaint[]>, [id]);
  const hasOpen = (mine ?? []).some((c) => c.status === 'new' || c.status === 'in_review');

  const submit = async () => {
    if (!category) return;
    setBusy(true); setError(null);
    const { error: e } = await supabase.rpc('submit_complaint', { p_mission: id, p_category: category, p_description: description.trim() });
    setBusy(false);
    if (e) { setError(t(`errors.${errorKey(e)}` as never, { defaultValue: t('errors.unknown') })); return; }
    setSent(true); setCategory(null); setDescription('');
    await reload();
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: t('complaint.title') }} />
      <Banner tone="primary" icon="lock-closed">{t('complaint.intro')}</Banner>

      {sent ? (
        <>
          <Banner tone="success" icon="checkmark-circle">{t('complaint.sent')}</Banner>
          <Button title={t('common.done')} onPress={() => router.back()} />
        </>
      ) : !hasOpen ? (
        <Card style={{ gap: space.lg }}>
          <H2>{t('complaint.category')}</H2>
          <Row>
            {CATEGORIES.map((c) => (
              <Chip key={c} label={t(`complaint.categories.${c}`)} selected={category === c} onPress={() => setCategory(c)} />
            ))}
          </Row>
          <Field label={t('complaint.description')} value={description} onChangeText={setDescription} multiline maxLength={3000}
            placeholder={t('complaint.descriptionPlaceholder')} />
          {category === 'behavior' || category === 'fraud' ? <Banner tone="warning" icon="warning">{t('complaint.urgent')}</Banner> : null}
          {error ? <Banner tone="danger" icon="alert-circle">{error}</Banner> : null}
          <Button icon="flag" title={t('complaint.submit')} onPress={submit} loading={busy}
            disabled={!category || description.trim().length < 10} />
        </Card>
      ) : null}

      <H2>{t('complaint.mine')}</H2>
      {(mine ?? []).length === 0 ? <Empty icon="flag-outline" text={t('complaint.none')} /> : null}
      {(mine ?? []).map((c) => (
        <Card key={c.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontWeight: '700' }}>{t(`complaint.categories.${c.category}`)}</Body>
            <Pill tone={STATUS_TONE[c.status]} label={t(`complaint.status.${c.status}`)} />
          </Row>
          <Body small>{c.description}</Body>
          <Body muted small>{fmtDate(c.created_at)}</Body>
          {c.admin_note ? (
            <View style={{ marginTop: space.xs }}>
              <Banner tone="info" icon="chatbubble-ellipses">{t('complaint.adminNote', { note: c.admin_note })}</Banner>
            </View>
          ) : null}
        </Card>
      ))}
    </Screen>
  );
}

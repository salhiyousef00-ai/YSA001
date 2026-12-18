import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Avatar, Banner, Body, Button, Divider, HighlightCard, ListItem, Pill, Row, Screen, SectionCard } from '@/components/ui';
import { VerificationPill } from '@/components/status';
import { LanguagePicker } from '@/components/LanguagePicker';
import { errorKey, supabase } from '@/lib/supabase';
import { confirmDialog, infoDialog } from '@/lib/dialog';
import { useMe } from '@/providers/AuthProvider';
import { colors, font, space } from '@/theme';

export default function ProfileTab() {
  const { t } = useTranslation();
  const { uid, profile, providerProfile, signOut } = useMe();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isProvider = profile.role === 'provider';

  const deleteAccount = () => {
    confirmDialog({
      title: t('profile.deleteAccount'), message: t('profile.deleteConfirm'), confirmLabel: t('common.delete'),
      cancelLabel: t('common.cancel'), destructive: true, onConfirm: async () => {
        setDeleting(true); setError(null);
        const { error: e } = await supabase.functions.invoke('delete-account', { method: 'POST' });
        setDeleting(false);
        if (e) {
          let code = 'unknown';
          try { code = (await (e as { context?: Response }).context?.json())?.error ?? errorKey(e); } catch { /* ignore */ }
          setError(t(`errors.${code}` as never, { defaultValue: t('errors.unknown') }));
          return;
        }
        infoDialog(t('profile.deleted'));
        await signOut();
      },
    });
  };

  return (
    <Screen edges={['top', 'left', 'right']}>
      <HighlightCard>
        <Row gap={space.lg} style={{ flexWrap: 'nowrap' }}>
          <Avatar name={profile.full_name} size={64} light />
          <View style={{ flex: 1, gap: 4 }}>
            <Text accessibilityRole="header" style={[font.h2, { color: colors.onPrimary }]}>{profile.full_name ?? '—'}</Text>
            {profile.phone ? <Body small style={{ color: 'rgba(255,255,255,0.8)' }}>{profile.phone}</Body> : null}
            <Row>
              <Pill tone="primary" icon={isProvider ? 'construct' : 'airplane'} label={isProvider ? t('pages.roleProvider') : t('pages.roleClient')} />
              {isProvider && providerProfile ? <VerificationPill status={providerProfile.verification_status} /> : null}
            </Row>
          </View>
        </Row>
      </HighlightCard>
      {isProvider && providerProfile ? (
        <SectionCard title={t('pages.account')} icon="briefcase-outline">
          <ListItem icon="shield-checkmark-outline" title={t('profile.verification')} onPress={() => router.push('/verification')} />
          <Divider />
          <ListItem icon="person-outline" title={t('profile.publicProfile')} onPress={() => router.push(`/provider/${uid}`)} />
          <Divider />
          <ListItem icon="options-outline" title={t('profile.editServices')} onPress={() => router.push('/settings/services')} />
        </SectionCard>
      ) : null}
      <SectionCard title={t('profile.language')} icon="language-outline">
        <LanguagePicker persistForUser={uid} />
      </SectionCard>
      <SectionCard title={t('pages.settings')} icon="settings-outline">
        <Body muted small>{t('profile.privacy')}</Body>
        <Button variant="secondary" icon="log-out-outline" title={t('auth.signOut')} onPress={signOut} />
      </SectionCard>
      {error ? <Banner tone="danger">{error}</Banner> : null}
      <SectionCard title={t('pages.dangerZone')} icon="warning-outline">
        <Button variant="danger" icon="trash-outline" title={t('profile.deleteAccount')} onPress={deleteAccount} loading={deleting} />
      </SectionCard>
    </Screen>
  );
}

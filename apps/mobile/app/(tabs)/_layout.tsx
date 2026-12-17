import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/providers/AuthProvider';
import { colors, shadow } from '@/theme';
import { Loading, type IconName } from '@/components/ui';

// Icône pleine quand l'onglet est actif, contour sinon
const icon = (name: string) => ({ color, size, focused }: { color: string | import("react-native").ColorValue; size: number; focused: boolean }) =>
  <Ionicons name={(focused ? name : `${name}-outline`) as IconName} size={size} color={color as string} />;

export default function TabsLayout() {
  const { t } = useTranslation();
  const { session, profile } = useAuth();
  // Les onglets exigent un utilisateur connecté et un profil chargé (évite un plantage au démarrage)
  if (!session) return <Redirect href="/(auth)/welcome" />;
  if (!profile) return <Loading />;
  const isProvider = profile.role === 'provider';
  return (
    <Tabs screenOptions={{
      tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.textMuted,
      headerTintColor: colors.text, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false,
      headerTitleStyle: { fontWeight: '700', fontSize: 18 }, sceneStyle: { backgroundColor: colors.bg },
      tabBarStyle: { backgroundColor: colors.surface, borderTopWidth: 0, height: 68, paddingTop: 8, paddingBottom: 10, ...shadow.bar },
      tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
    }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarIcon: icon('home'), headerShown: false }} />
      <Tabs.Screen name="requests" options={{ title: t('tabs.requests'), tabBarIcon: icon('document-text'), href: isProvider ? null : undefined }} />
      <Tabs.Screen name="jobs" options={{ title: t('tabs.jobs'), tabBarIcon: icon('briefcase'), href: isProvider ? undefined : null }} />
      <Tabs.Screen name="wallet" options={{ title: t('tabs.wallet'), tabBarIcon: icon('wallet') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: icon('person-circle') }} />
    </Tabs>
  );
}

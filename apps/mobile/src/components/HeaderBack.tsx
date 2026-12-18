import { Ionicons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { I18nManager, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors } from '@/theme';

/** Écran parent quand il n'y a pas d'historique (page web rechargée, lien direct, notification). */
export function parentPath(pathname: string): string {
  const parts = pathname.split('/').filter(Boolean);
  // /mission/{id}/report|chat|review → /mission/{id}
  if (parts[0] === 'mission' && parts.length > 2) return `/mission/${parts[1]}`;
  return '/';
}

/** Bouton retour toujours visible : revient en arrière, ou vers l'écran parent s'il n'y a pas d'historique. */
export function HeaderBack() {
  const { t } = useTranslation();
  const pathname = usePathname();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8}
      onPress={() => (router.canGoBack() ? router.back() : router.replace(parentPath(pathname) as never))}
      style={({ pressed }) => ({
        width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginEnd: 8,
        backgroundColor: pressed ? colors.primarySoft : colors.surfaceAlt,
      })}>
      <Ionicons name={I18nManager.isRTL ? 'arrow-forward' : 'arrow-back'} size={22} color={colors.primary} />
    </Pressable>
  );
}

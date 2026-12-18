import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View,
  type TextInputProps, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { formatMAD } from '@wasla/shared';
import { colors, contentMaxWidth, font, minTouch, radius, shadow, space, toneColors, type Tone } from '@/theme';
import { currentLocale } from '@/i18n';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Screen({ children, scroll = true, refreshing, onRefresh, padded = true, edges }: {
  children: ReactNode; scroll?: boolean; refreshing?: boolean; onRefresh?: () => void; padded?: boolean;
  edges?: ('top' | 'bottom' | 'left' | 'right')[];
}) {
  const content = <View style={[padded && styles.padded, styles.content, { gap: space.lg }]}>{children}</View>;
  return (
    <SafeAreaView style={styles.screen} edges={edges ?? ['left', 'right', 'bottom']}>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: space.xxl }}
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.primary} /> : undefined}
        >{content}</ScrollView>
      ) : <View style={[{ flex: 1 }, padded && styles.padded, styles.content]}>{children}</View>}
    </SafeAreaView>
  );
}

export function Title({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text accessibilityRole="header" style={[font.title, { color: colors.text }]}>{children}</Text>
      {sub ? <Text style={[font.body, { color: colors.textMuted }]}>{sub}</Text> : null}
    </View>
  );
}

export function H2({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const title = <Text accessibilityRole="header" style={[font.h2, { color: colors.text, flexShrink: 1 }]}>{children}</Text>;
  if (!action) return <View style={{ marginTop: space.xs }}>{title}</View>;
  return <View style={{ marginTop: space.xs, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>{title}{action}</View>;
}

/** Bandeau d'en-tête coloré, avec motif géométrique discret. */
export function Hero({ title, subtitle, eyebrow, children, icon }: {
  title: ReactNode; subtitle?: ReactNode; eyebrow?: ReactNode; children?: ReactNode; icon?: IconName;
}) {
  return (
    <View style={styles.hero}>
      <Motif size={220} style={{ position: 'absolute', top: -70, end: -60 }} />
      <Motif size={110} style={{ position: 'absolute', bottom: -40, end: 90 }} opacity={0.06} />
      <View style={{ gap: space.sm }}>
        {icon ? <View style={styles.heroIcon}><Ionicons name={icon} size={22} color={colors.onPrimary} /></View> : null}
        {eyebrow ? <Text style={[font.small, { color: 'rgba(255,255,255,0.75)', fontWeight: '600' }]}>{eyebrow}</Text> : null}
        <Text accessibilityRole="header" style={[font.title, { color: colors.onPrimary }]}>{title}</Text>
        {subtitle ? <Text style={[font.body, { color: 'rgba(255,255,255,0.85)' }]}>{subtitle}</Text> : null}
      </View>
      {children ? <View style={{ gap: space.sm, marginTop: space.md }}>{children}</View> : null}
    </View>
  );
}

/** Étoile à huit branches (deux carrés superposés), utilisée comme motif décoratif. */
export function Motif({ size, style, opacity = 0.09, color = '#FFFFFF' }: { size: number; style?: ViewStyle; opacity?: number; color?: string }) {
  const sq = { position: 'absolute' as const, width: size * 0.7, height: size * 0.7, top: size * 0.15, left: size * 0.15,
    borderWidth: size * 0.06, borderColor: color, borderRadius: size * 0.04 };
  return (
    <View pointerEvents="none" style={[{ width: size, height: size, opacity }, style]}>
      <View style={sq} />
      <View style={[sq, { transform: [{ rotate: '45deg' }] }]} />
    </View>
  );
}

/** Tuile de chiffre clé */
export function Stat({ icon, label, value, tone = 'primary' }: { icon: IconName; label: string; value: ReactNode; tone?: Tone }) {
  const c = toneColors[tone];
  return (
    <View style={[styles.card, styles.stat]}>
      <View style={[styles.iconWrap, { backgroundColor: c.bg }]}><Ionicons name={icon} size={18} color={c.fg} /></View>
      <Text style={[font.h2, { color: colors.text, fontVariant: ['tabular-nums'] }]}>{value}</Text>
      <Text style={[font.caption, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

export function Body({ children, muted, small, style }: { children: ReactNode; muted?: boolean; small?: boolean; style?: object }) {
  return <Text style={[small ? font.small : font.body, { color: muted ? colors.textMuted : colors.text }, style]}>{children}</Text>;
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'light';
export function Button({ title, onPress, variant = 'primary', loading, disabled, icon, accessibilityHint, style }: {
  title: string; onPress?: () => void; variant?: ButtonVariant; loading?: boolean; disabled?: boolean;
  icon?: IconName; accessibilityHint?: string; style?: ViewStyle;
}) {
  const v = buttonVariants[variant];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={title} accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      onPress={onPress} disabled={isDisabled}
      style={({ pressed }) => [styles.button, { backgroundColor: pressed ? v.pressed : v.bg, borderColor: v.border },
        variant === 'primary' && !isDisabled && shadow.raised, pressed && { transform: [{ scale: 0.98 }] },
        isDisabled && { opacity: 0.5 }, style]}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : (
        <>
          {icon ? <Ionicons name={icon} size={20} color={v.fg} /> : null}
          <Text style={[font.h3, { color: v.fg }]} numberOfLines={1}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}
const buttonVariants: Record<ButtonVariant, { bg: string; pressed: string; fg: string; border: string }> = {
  primary: { bg: colors.primary, pressed: colors.primaryPressed, fg: colors.onPrimary, border: colors.primary },
  secondary: { bg: colors.primarySoft, pressed: '#D2E8DB', fg: colors.primary, border: colors.primarySoft },
  ghost: { bg: 'transparent', pressed: colors.surfaceAlt, fg: colors.primary, border: 'transparent' },
  danger: { bg: colors.surface, pressed: colors.dangerSoft, fg: colors.danger, border: colors.danger },
  light: { bg: colors.surface, pressed: colors.primarySoft, fg: colors.primary, border: colors.surface },
};

export function Card({ children, onPress, style, accessibilityLabel }: {
  children: ReactNode; onPress?: () => void; style?: ViewStyle; accessibilityLabel?: string;
}) {
  if (!onPress) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.surfaceAlt, transform: [{ scale: 0.99 }] }, style]}>
      {children}
    </Pressable>
  );
}

/** Pastille d'icône colorée */
export function IconTile({ icon, tone = 'primary', size = 44 }: { icon: IconName; tone?: Tone; size?: number }) {
  const c = toneColors[tone];
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={size * 0.48} color={c.fg} />
    </View>
  );
}

/** Avatar à initiales */
export function Avatar({ name, size = 56, light }: { name?: string | null; size?: number; light?: boolean }) {
  const initials = (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
      backgroundColor: light ? 'rgba(255,255,255,0.18)' : colors.primarySoft }}>
      <Text style={{ fontSize: size * 0.38, fontWeight: '800', color: light ? colors.onPrimary : colors.primary }}>{initials}</Text>
    </View>
  );
}

/** En-tête de page : titre, sous-titre et action éventuelle */
export function PageHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <View style={{ gap: space.md }}>
      <Title sub={subtitle}>{title}</Title>
      {action}
    </View>
  );
}

/** Carte mise en avant (fond émeraude), pour les montants et résumés */
export function HighlightCard({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[styles.hero, { gap: space.sm }, style]}>
      <Motif size={200} style={{ position: 'absolute', top: -60, end: -50 }} />
      {children}
    </View>
  );
}

/** Carte de section avec titre et icône */
export function SectionCard({ title, icon, action, children, style }: {
  title?: ReactNode; icon?: IconName; action?: ReactNode; children: ReactNode; style?: ViewStyle;
}) {
  return (
    <View style={[styles.card, { gap: space.md }, style]}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          {icon ? <Ionicons name={icon} size={20} color={colors.primary} /> : null}
          <Text accessibilityRole="header" style={[font.h3, { color: colors.text, flex: 1 }]}>{title}</Text>
          {action}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** Carte d'élément de liste : icône, titre, sous-titre, pied */
export function ItemCard({ icon, tone = 'primary', title, subtitle, top, footer, children, onPress, accent }: {
  icon?: IconName; tone?: Tone; title: ReactNode; subtitle?: ReactNode; top?: ReactNode; footer?: ReactNode;
  children?: ReactNode; onPress?: () => void; accent?: string;
}) {
  return (
    <Card onPress={onPress} accessibilityLabel={typeof title === 'string' ? title : undefined}
      style={accent ? { borderStartWidth: 4, borderStartColor: accent } : undefined}>
      {top}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {icon ? <IconTile icon={icon} tone={tone} size={52} /> : null}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[font.h3, { color: colors.text }]} numberOfLines={2}>{title}</Text>
          {subtitle ? <Text style={[font.small, { color: colors.textMuted }]} numberOfLines={2}>{subtitle}</Text> : null}
        </View>
        {onPress ? <Ionicons name="chevron-forward" size={20} color={colors.textMuted} /> : null}
      </View>
      {children}
      {footer ? <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, marginTop: space.xs, flexWrap: 'wrap' }}>{footer}</View> : null}
    </Card>
  );
}

/** Style d'une carte sélectionnable (choix de service, de rôle…) */
export const selectedCardStyle: ViewStyle = { borderWidth: 2, borderColor: colors.primary, backgroundColor: '#F4FAF6' };

export function Field({ label, hint, error, ...props }: TextInputProps & { label: string; hint?: string; error?: string | null }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text style={[font.small, { color: colors.text, fontWeight: '600' }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label} accessibilityHint={hint}
        placeholderTextColor={colors.textMuted}
        style={[styles.input, props.multiline && { minHeight: 110, textAlignVertical: 'top' }, error ? { borderColor: colors.danger } : null]}
        {...props}
      />
      {error ? <Text accessibilityLiveRegion="polite" style={[font.caption, { color: colors.danger }]}>{error}</Text>
        : hint ? <Text style={[font.caption, { color: colors.textMuted }]}>{hint}</Text> : null}
    </View>
  );
}

export function Pill({ label, tone = 'neutral', icon }: { label: string; tone?: Tone; icon?: IconName }) {
  const c = toneColors[tone];
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      {icon ? <Ionicons name={icon} size={14} color={c.fg} /> : null}
      <Text style={[font.caption, { color: c.fg, fontWeight: '600' }]}>{label}</Text>
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel={label} onPress={onPress}
      style={[styles.chip, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
      {selected ? <Ionicons name="checkmark" size={16} color={colors.onPrimary} /> : null}
      <Text style={[font.small, { color: selected ? colors.onPrimary : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, style, gap = space.sm }: { children: ReactNode; style?: ViewStyle; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Banner({ tone = 'info', icon = 'information-circle', children, action }: {
  tone?: Tone; icon?: IconName; children: ReactNode; action?: ReactNode;
}) {
  const c = toneColors[tone];
  return (
    <View accessibilityRole="alert" style={[styles.banner, { backgroundColor: c.bg }]}>
      <Ionicons name={icon} size={22} color={c.fg} />
      <View style={{ flex: 1, gap: space.sm }}>
        <Text style={[font.small, { color: c.fg }]}>{children}</Text>
        {action}
      </View>
    </View>
  );
}

export function Empty({ icon = 'leaf-outline', text }: { icon?: IconName; text: string }) {
  return (
    <View style={{ alignItems: 'center', padding: space.xl, gap: space.md }}>
      <View style={styles.emptyIcon}><Ionicons name={icon} size={32} color={colors.primary} /></View>
      <Text style={[font.body, { color: colors.textMuted, textAlign: 'center', maxWidth: 360 }]}>{text}</Text>
    </View>
  );
}

export function Loading() {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, backgroundColor: colors.bg }}>
      <ActivityIndicator size="large" color={colors.primary} accessibilityLabel={t('common.loading')} />
    </View>
  );
}

export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ alignItems: 'center', padding: space.xl, gap: space.md }}>
      <Ionicons name="cloud-offline-outline" size={40} color={colors.danger} />
      <Body muted>{t('common.error')}</Body>
      {onRetry ? <Button variant="secondary" title={t('common.retry')} onPress={onRetry} /> : null}
    </View>
  );
}

export function Money({ cents, size = 'body', muted, color }: { cents: number; size?: 'body' | 'amount' | 'h3'; muted?: boolean; color?: string }) {
  const locale = currentLocale() === 'ar' ? 'ar-MA' : currentLocale() === 'en' ? 'en-MA' : 'fr-MA';
  return (
    <Text style={[size === 'amount' ? font.amount : size === 'h3' ? font.h3 : font.body,
      { color: color ?? (muted ? colors.textMuted : colors.text), fontVariant: ['tabular-nums'] }]}>
      {formatMAD(cents, locale)}
    </Text>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

export function ListItem({ icon, title, subtitle, right, onPress }: {
  icon?: IconName; title: string; subtitle?: string; right?: ReactNode; onPress?: () => void;
}) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress}
      style={({ pressed }) => [styles.listItem, pressed && { backgroundColor: colors.surfaceAlt }]}>
      {icon ? <View style={styles.iconWrap}><Ionicons name={icon} size={20} color={colors.primary} /></View> : null}
      <View style={{ flex: 1 }}>
        <Text style={[font.body, { color: colors.text }]}>{title}</Text>
        {subtitle ? <Text style={[font.small, { color: colors.textMuted }]}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} style={{ transform: [{ scaleX: 1 }] }} /> : null)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  padded: { padding: space.lg },
  content: { width: '100%', maxWidth: contentMaxWidth, alignSelf: 'center' },
  hero: { backgroundColor: colors.primary, borderRadius: radius.xl, padding: space.xl, overflow: 'hidden', ...shadow.raised },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  stat: { flex: 1, minWidth: 140, gap: space.xs },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  button: {
    minHeight: 52, borderRadius: radius.md, paddingHorizontal: space.xl, borderWidth: 1,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm,
  },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: space.lg, gap: space.sm,
    ...shadow.card,
  },
  input: {
    minHeight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: space.md, paddingVertical: space.sm, backgroundColor: colors.surface,
    fontSize: 16, color: colors.text, textAlign: 'auto',
  },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: space.md,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface,
  },
  banner: { flexDirection: 'row', gap: space.md, padding: space.lg, borderRadius: radius.lg, alignItems: 'flex-start' },
  listItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, paddingVertical: space.sm, paddingHorizontal: space.xs, borderRadius: radius.sm },
  iconWrap: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
});

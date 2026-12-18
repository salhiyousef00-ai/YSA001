import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTranslation } from 'react-i18next';
import { colors, font, radius, space } from '@/theme';

/** Champ avec icône d'en-tête, état de focus et bascule d'affichage pour les mots de passe. */
export function IconInput({ label, icon, hint, secure, ...props }: TextInputProps & {
  label: string; icon: keyof typeof Ionicons.glyphMap; hint?: string; secure?: boolean;
}) {
  const { t } = useTranslation();
  const [focus, setFocus] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={{ gap: space.xs }}>
      <Text style={[font.small, { color: colors.text, fontWeight: '600' }]}>{label}</Text>
      <View style={[styles.box, focus && styles.focus]}>
        <Ionicons name={icon} size={20} color={focus ? colors.primary : colors.textMuted} />
        <TextInput accessibilityLabel={label} placeholderTextColor={colors.textMuted} style={styles.input}
          secureTextEntry={secure && !shown} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} {...props} />
        {secure ? (
          <Pressable accessibilityRole="button" accessibilityLabel={shown ? t('auth.hidePassword') : t('auth.showPassword')}
            onPress={() => setShown((v) => !v)} hitSlop={10}>
            <Ionicons name={shown ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {hint ? <Text style={[font.caption, { color: colors.textMuted }]}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 54, paddingHorizontal: space.md,
    borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface },
  focus: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  input: { flex: 1, minWidth: 0, fontSize: 16, color: colors.text, paddingVertical: space.sm, textAlign: 'auto', outlineStyle: 'none' } as object,
});

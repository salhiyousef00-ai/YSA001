import { Alert, Platform } from 'react-native';

/**
 * Boîtes de dialogue multiplateformes : Alert.alert n'affiche rien sur le web (react-native-web),
 * on utilise alors window.confirm / window.alert.
 */
export function confirmDialog(opts: {
  title: string; message: string; confirmLabel: string; cancelLabel: string; destructive?: boolean; onConfirm: () => void;
}): void {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${opts.title}\n\n${opts.message}`)) opts.onConfirm();
    return;
  }
  Alert.alert(opts.title, opts.message, [
    { text: opts.cancelLabel, style: 'cancel' },
    { text: opts.confirmLabel, style: opts.destructive ? 'destructive' : 'default', onPress: opts.onConfirm },
  ]);
}

export function infoDialog(message: string): void {
  if (Platform.OS === 'web') globalThis.alert?.(message);
  else Alert.alert(message);
}

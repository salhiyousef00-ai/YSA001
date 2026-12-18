import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { AppState } from 'react-native';

const extra = (Constants.expoConfig?.extra ?? {}) as { supabaseUrl?: string; supabaseAnonKey?: string };
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? extra.supabaseUrl;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? extra.supabaseAnonKey;

if (!url || !anonKey) {
  throw new Error('EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY manquants (voir apps/mobile/.env.example)');
}

// Clé ANON uniquement : toute la sécurité repose sur la RLS et les RPC côté serveur.
export const supabase = createClient(url, anonKey, {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

/** Message d'erreur lisible : les RPC lèvent des codes (ex. `not_owner`) traduits via i18n `errors.*`. */
export function errorKey(e: unknown): string {
  const msg = typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  const code = msg.split(':')[0]?.trim() ?? 'unknown';
  return /^[a-z_]+$/.test(code) ? code : 'unknown';
}

/** Message brut d'une erreur (Supabase, Storage, réseau) pour le diagnostic. */
export function errorDetail(e: unknown): string {
  if (typeof e === 'object' && e) {
    const o = e as { message?: unknown; error?: unknown; statusCode?: unknown; status?: unknown };
    const msg = String(o.message ?? o.error ?? '');
    const status = o.statusCode ?? o.status;
    return status ? `${msg} [${String(status)}]` : msg;
  }
  return String(e);
}

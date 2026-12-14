import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { DEMO } from './demo';
import { ensureUser, supabase } from './supabase';

// First-party funnel events (gr_events). No third-party SDKs, no cookies.
const REF_KEY = 'gr_ref_v1';
const FIRST_KEY = 'gr_first_open_v1';
const JOIN_KEY = 'gr_join_v1';
let ref: string | null = null;

/** Reads ?c=creator (first touch, kept forever) and ?j=couple-code (the partner's invite). */
export async function captureLinks() {
  const stored = await AsyncStorage.getItem(REF_KEY).catch(() => null);
  let fromUrl: string | null = null;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const q = new URLSearchParams(window.location.search);
    const c = q.get('c');
    if (c && /^[a-z0-9_-]{2,30}$/i.test(c)) fromUrl = c.toLowerCase();
    const j = q.get('j');
    if (j && /^[a-z0-9]{6}$/i.test(j)) {
      await AsyncStorage.setItem(JOIN_KEY, j.toLowerCase()).catch(() => {});
      if (!fromUrl) fromUrl = 'partner';
    }
  }
  ref = stored ?? fromUrl;
  if (!stored && fromUrl) await AsyncStorage.setItem(REF_KEY, fromUrl).catch(() => {});
  if (!(await AsyncStorage.getItem(FIRST_KEY).catch(() => null))) {
    await AsyncStorage.setItem(FIRST_KEY, '1').catch(() => {});
    const referrer = Platform.OS === 'web' && typeof document !== 'undefined' && document.referrer
      ? new URL(document.referrer).hostname : undefined;
    track('first_open', { platform: Platform.OS, referrer });
  }
}

export const getJoinCode = () => AsyncStorage.getItem(JOIN_KEY).catch(() => null);
export const clearJoinCode = () => AsyncStorage.removeItem(JOIN_KEY).catch(() => {});

/** The creator code this person arrived with (first touch), if any. */
export const creatorRef = () => (ref && ref !== 'partner' ? ref : null);

/** Fire-and-forget. Never throws, never blocks the UI. */
export function track(name: string, props: Record<string, unknown> = {}) {
  if (DEMO) return;
  (async () => {
    try {
      const userId = await ensureUser();
      await supabase.from('gr_events').insert({ user_id: userId, name, props, ref });
    } catch {
      /* analytics must never break the app */
    }
  })();
}

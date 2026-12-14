import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { DEMO } from './demo';
import { isIOS, isStandalone } from './pwa';
import { ensureUser, supabase } from './supabase';
import { track } from './track';

// Web push and the app-icon badge: the web's stand-in for home-screen widgets.
// iPhone only allows push (and badges) once the site is on the home screen (iOS 16.4+).

export type PushState = 'unsupported' | 'install-first' | 'denied' | 'on' | 'off';

function supported() {
  return Platform.OS === 'web' && typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function pushState(): Promise<PushState> {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return 'unsupported';
  if (isIOS() && !isStandalone()) return 'install-first';
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? 'on' : 'off';
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  await ensureUser();
  const { data, error } = await supabase.functions.invoke('gr-push', { body });
  if (error) throw error;
  return data as T;
}

function keyBytes(base64url: string) {
  const pad = '='.repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const platform = () => (isIOS() ? 'ios' : /android/i.test(navigator.userAgent) ? 'android' : 'desktop');

/** Asks permission (must run from a tap), subscribes this browser and registers it. */
export async function enablePush(where: string): Promise<PushState> {
  if (!supported()) return pushState();
  track('push_prompt', { where });
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    track('push_denied', { where, permission });
    return pushState();
  }
  try {
    const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register('/sw.js'));
    await navigator.serviceWorker.ready;
    const { key } = await call<{ key: string }>({ action: 'key' });
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
    await call({ action: 'subscribe', subscription: sub.toJSON(), platform: platform() });
    track('push_enabled', { where });
    return 'on';
  } catch (e) {
    track('push_error', { where, message: String(e).slice(0, 120) });
    return pushState();
  }
}

/** On every visit: keep the server copy fresh (endpoints rotate). */
export async function refreshPush() {
  if (DEMO || !supported() || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await call({ action: 'subscribe', subscription: sub.toJSON(), platform: platform() }).catch(() => {});
  if (new URLSearchParams(window.location.search).get('from') === 'push') track('push_open');
}

/** Tells the partner's phone (the server decides who and what; each nudge goes once a day). */
export function nudge(kind: 'answered' | 'poke' | 'thinking' | 'spicy' | 'ask', extra: Record<string, string> = {}) {
  if (DEMO) return;
  call({ action: 'nudge', kind, ...extra }).catch(() => {});
}

/** Red dot on the installed app's icon while your partner's answer is waiting for yours. */
export function setBadge(on: boolean) {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return;
  const n = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  try {
    if (on) n.setAppBadge?.(1)?.catch(() => {});
    else n.clearAppBadge?.()?.catch(() => {});
  } catch {
    /* not supported */
  }
}

const ASKED_KEY = 'gr_push_asked_at';
/** Our own "want a heads-up?" card: at most every 3 days after a "not now". */
export async function shouldAsk(): Promise<boolean> {
  const v = await AsyncStorage.getItem(ASKED_KEY).catch(() => null);
  return !v || Date.now() - Number(v) > 3 * 86400000;
}
export async function snoozeAsk() {
  await AsyncStorage.setItem(ASKED_KEY, String(Date.now())).catch(() => {});
}

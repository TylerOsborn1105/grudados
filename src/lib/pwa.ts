import { Platform } from 'react-native';


// Web only: make the site installable ("Adicionar à tela inicial") and keep Chrome's install prompt
// so we can offer it from our own button at a good moment.
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  const head = document.head;
  const add = (tag: string, attrs: Record<string, string>) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    head.appendChild(el);
  };
  add('link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' });
  add('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Unbounded:wght@500&family=DM+Sans:wght@400;600;700&display=swap' });
  add('link', { rel: 'manifest', href: '/manifest.json' });
  const style = document.createElement('style');
  style.textContent = '@keyframes grDrift{0%{transform:skewY(12deg) translate3d(0,0,0)}100%{transform:skewY(12deg) translate3d(-22%,0,0)}}' +
    '@media (prefers-reduced-motion: reduce){*{animation:none!important}}';
  head.appendChild(style);
  add('link', { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' });
  add('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
  add('meta', { name: 'apple-mobile-web-app-title', content: 'Grudados' });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    listeners.forEach((l) => l());
  });
}

/**
 * The add-to-home-screen / notification tip.
 * Never on the first copy, never once the app is installed, and at most once later
 * (after a few copies, or on a copy after a return visit).
 */
export function copyTipDue(o: { standalone: boolean; copies: number; visits: number; shown: boolean }) {
  if (o.standalone || o.shown || o.copies < 2) return false;
  return o.copies >= 3 || o.visits >= 2;
}

export function isStandalone() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return true;
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function isIOS() {
  return Platform.OS === 'web' && typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/** Instagram, TikTok and Facebook open links in their own browser, which can't install anything. */
export function isInAppBrowser() {
  return Platform.OS === 'web' && typeof navigator !== 'undefined' && /Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance|BytedanceWebview|Line\//i.test(navigator.userAgent);
}

export type InstallMode = 'prompt' | 'ios' | 'inapp' | 'android' | null;

/**
 * 'prompt' = one-tap install; 'ios' = Safari Share-menu steps; 'inapp' = open in the real browser first;
 * 'android' = Chrome menu fallback; null = already installed or not on the web.
 */
export function installMode(): InstallMode {
  if (Platform.OS !== 'web' || isStandalone()) return null;
  if (isInAppBrowser()) return 'inapp';
  if (deferred) return 'prompt';
  if (isIOS()) return 'ios';
  if (/android/i.test(navigator.userAgent)) return 'android';
  return null;
}

export function onInstallAvailable(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  return outcome === 'accepted';
}

/**
 * Android only: an intent link that reopens this exact page (with ?c= and ?j=) in Chrome, so the couple
 * isn't stranded in Instagram's or TikTok's browser, whose storage the installed app never sees.
 */
export function chromeIntent() {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !/android/i.test(navigator.userAgent)) return null;
  const { host, pathname, search, href } = window.location;
  return `intent://${host}${pathname}${search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`;
}

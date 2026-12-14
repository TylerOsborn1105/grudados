// Grudados: "Pôr do sol". Late sun by day (warm cream, sunset coral and pink, plum ink),
// deep plum by night (after 20h, and always inside Modo Picante). One owned color: the sunset.
export type Palette = {
  bg: string; surface: string; surfaceHigh: string; line: string; text: string; muted: string;
  accent: string; accentSoft: string; accentInk: string; gold: string; green: string; danger: string;
  me: string; them: string; wa: string; sun: string; pink: string; plum: string; night: boolean;
  cta: string; ctaInk: string; hair: string;
};

export const DAY: Palette = {
  bg: '#FFF4EC',
  surface: '#FFFFFF',
  surfaceHigh: '#FFE6D8',
  line: '#F6D6C4',
  text: '#2A0E36',
  muted: '#7A5C82',
  accent: '#D0392B', // sunset coral deep enough for text on cream
  accentSoft: '#FFE1D3',
  accentInk: '#2A0E36', // plum ink on the bright sunset fill
  gold: '#9A6100',
  green: '#2F8F5B',
  danger: '#C2362F',
  me: '#FFE1D3',
  them: '#F6E0F0',
  wa: '#25D366',
  sun: '#FF7A3D',
  pink: '#FF4F8B',
  plum: '#2A0E36',
  night: false,
  cta: '#2A0E36',
  ctaInk: '#FFF4EC',
  hair: 'rgba(42,14,54,0.10)',
};

export const NIGHT: Palette = {
  bg: '#2A0E36',
  surface: '#3D1A4D',
  surfaceHigh: '#4A2159',
  line: '#55286A',
  text: '#FFF3EA',
  muted: '#CDB3D6',
  accent: '#FF7A3D',
  accentSoft: '#4E2048',
  accentInk: '#2A0E36',
  gold: '#FFB347',
  green: '#5FD08F',
  danger: '#FF6B6B',
  me: '#5A2452',
  them: '#55286A',
  wa: '#25D366',
  sun: '#FF7A3D',
  pink: '#FF4F8B',
  plum: '#1C0824',
  night: true,
  cta: '#FFF3EA',
  ctaInk: '#2A0E36',
  hair: 'rgba(255,243,234,0.12)',
};

/** Live palette. Screens read it at render; the app state re-renders everyone when the mode flips. */
export const colors: Palette = { ...DAY };

export const isNightHour = (d = new Date()) => d.getHours() >= 20 || d.getHours() < 6;

export function applyMode(night: boolean) {
  Object.assign(colors, night ? NIGHT : DAY);
  if (typeof document !== 'undefined') {
    document.documentElement.style.background = colors.bg;
    document.body.style.background = colors.bg;
    document.documentElement.style.colorScheme = night ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.bg);
  }
}

/** The sunset fill for primary buttons and heroes (web). */
export const sunset = (deg = 120) => `linear-gradient(${deg}deg, ${colors.sun} 0%, ${colors.pink} 100%)`;

export const fonts = {
  body: '"DM Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  display: 'Unbounded, "DM Sans", system-ui, sans-serif',
};

/** Stripe-style ribbon: a skewed band of sunset light. */
export const ribbon = () =>
  'radial-gradient(60% 80% at 20% 40%, #FFC26B 0%, rgba(255,194,107,0) 60%),' +
  'radial-gradient(50% 70% at 65% 30%, #FF4F8B 0%, rgba(255,79,139,0) 65%),' +
  'radial-gradient(60% 90% at 90% 70%, #7B2D8E 0%, rgba(123,45,142,0) 70%),' +
  'linear-gradient(100deg, #FF9A4D 0%, #FF7A3D 25%, #FF4F8B 55%, #B03A8C 78%, #4A1A5E 100%)';

export const radius = { card: 18, pill: 999, button: 14 };

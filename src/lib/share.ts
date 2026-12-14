import { Linking, Platform } from 'react-native';
import { track } from './track';

const origin = () => (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : 'https://grudados.app');

export const inviteLink = (code: string) => `${origin()}/?j=${code}`;

/** The invite, with the partner's name first so it reads like a message from them, not an ad. */
export const inviteText = (partner: string | null | undefined, code: string) =>
  `${partner ? `${partner}, b` : 'B'}aixei um app pra gente: uma pergunta por dia, e você só vê a minha resposta quando responder a sua 👀💛 ${inviteLink(code)}`;

/** For when the partner isn't on WhatsApp: copies the invite. Resolves true when it worked. */
export async function copyText(text: string) {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* fall through */ }
  return false;
}

/** Opens WhatsApp with a ready message; the person picks their partner's chat and sends it themselves. */
export function openWhatsApp(text: string, what: string) {
  track('whatsapp', { what });
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.open(url, '_blank');
  else Linking.openURL(url).catch(() => {});
}

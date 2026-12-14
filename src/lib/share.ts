import { Linking, Platform } from 'react-native';
import { track } from './track';

const origin = () => (Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : 'https://grudados.app');

export const inviteLink = (code: string) => `${origin()}/?j=${code}`;

/** Opens WhatsApp with a ready message; the person picks their partner's chat and sends it themselves. */
export function openWhatsApp(text: string, what: string) {
  track('whatsapp', { what });
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  if (Platform.OS === 'web' && typeof window !== 'undefined') window.open(url, '_blank');
  else Linking.openURL(url).catch(() => {});
}

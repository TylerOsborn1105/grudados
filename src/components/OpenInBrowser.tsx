import { Linking, Platform, View } from 'react-native';
import { Button, Card, Muted, T } from '@/components/ui';
import { chromeIntent, isInAppBrowser, isIOS } from '@/lib/pwa';
import { track } from '@/lib/track';
import { colors } from '@/theme';

/**
 * Shown before anything is typed when the page opened inside Instagram, TikTok or Facebook. Whatever
 * they set up there stays there: the installed app and the partner's link would never find it.
 */
export function OpenInBrowser() {
  if (!isInAppBrowser()) return null;
  const intent = chromeIntent();
  const open = () => {
    track('inapp_open_chrome');
    if (!intent) return;
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.location.href = intent;
    else Linking.openURL(intent).catch(() => {});
  };
  return (
    <Card style={{ gap: 10, borderColor: colors.accent }}>
      <T style={{ fontWeight: '700' }}>Abra no {intent ? 'Chrome' : 'Safari'} antes de começar</T>
      <Muted>
        {intent
          ? 'Aqui dentro do app o Grudados não fica salvo no seu celular.'
          : `Aqui dentro do app o Grudados não fica salvo no seu celular. Toque em ${isIOS() ? '•••' : '⋮'} lá em cima e escolha "Abrir no navegador".`}
      </Muted>
      {intent && (
        <View>
          <Button label="Abrir no Chrome" onPress={open} />
        </View>
      )}
    </Card>
  );
}

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { isError, unlock, type State } from '@/lib/api';
import type { DoorRef } from '@/lib/doors';
import { openWhatsApp } from '@/lib/share';
import { nudge } from '@/lib/webpush';
import { useApp } from '@/lib/state';
import { track } from '@/lib/track';
import { colors } from '@/theme';
import { Button, Card, H, Icon, Muted } from './ui';

/**
 * A closed door. Whoever started the couple sees the R$4,90 offer; the partner never gets pushed to pay:
 * their main button asks the starter on WhatsApp ("pedir pro amor"). Welcome gifts open anything, for either.
 */
export function Lock({ s, d }: { s: State; d: DoorRef }) {
  const { setState } = useApp();
  const c = s.couple!;
  const gifts = c.gifts ?? 0;
  const [busy, setBusy] = useState(false);

  useEffect(() => { track('door_view', { door: d.door }); }, [d.door]);

  const useGift = async () => {
    track('door_tap', { door: d.door, via: 'gift' });
    setBusy(true);
    try {
      const r = await unlock(d.door, d.key, 'gift');
      if (!isError(r)) setState(r);
    } finally {
      setBusy(false);
    }
  };
  const buy = () => {
    track('door_tap', { door: d.door, via: 'buy' });
    router.push({ pathname: '/paywall', params: { from: 'door', door: d.door, key: d.key } });
  };
  const ask = () => {
    track('partner_ask', { door: d.door });
    nudge('ask', { door: d.door, key: d.key });
    const link = typeof window !== 'undefined' ? `${window.location.origin}/?door=${d.door}&key=${d.key}` : '';
    const lines: Record<string, string> = {
      spicy: 'Amor, bora abrir o Modo Picante hoje? Umas perguntas só nossas 💛',
      deeper: 'Amor, quero ir mais fundo na pergunta de hoje com você 🌊',
      recap: 'Amor, a retrospectiva do nosso mês tá pronta 🎉',
      milestone: 'Amor, olha o marco que a gente bateu 🏆',
      rescue: 'Amor, a gente perdeu a sequência ontem 😭 Salva?',
      deck: 'Amor, bora liberar o modo encontro hoje à noite? 🕯️',
    };
    openWhatsApp(`${lines[d.door]} ${link}`, 'ask');
  };

  const starter = c.starterName || 'seu amor';
  return (
    <Card style={{ gap: 12, alignItems: 'center', paddingVertical: 28 }}>
      <View style={{ width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: colors.hair, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={d.icon} size={24} color={colors.accent} />
      </View>
      <H size={24} style={{ textAlign: 'center' }}>{d.title}</H>
      <Muted style={{ textAlign: 'center' }}>{d.teaser}</Muted>
      <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 6 }}>
        {gifts > 0 && <Button icon="gift" label={`Usar 1 presente (${gifts === 1 ? 'resta 1' : `restam ${gifts}`})`} busy={busy} onPress={useGift} />}
        {c.iStarted ? (
          <Button kind={gifts > 0 ? 'ghost' : 'primary'} icon="lock" label={`Abrir · ${d.price}`} onPress={buy} />
        ) : (
          <>
            <Button kind={gifts > 0 ? 'ghost' : 'wa'} label={`Pedir pra ${starter}`} onPress={ask} />
            <Button kind="ghost" label={`Eu mesmo(a) abro · ${d.price}`} onPress={buy} />
          </>
        )}
      </View>
      {!c.premium && <Muted style={{ fontSize: 12, textAlign: 'center', color: colors.muted }}>Com o Premium, tudo isso vem incluso pros dois.</Muted>}
    </Card>
  );
}

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, H, Icon, Mark, Muted, Over, Ribbon, T, type IconName } from '@/components/ui';
import { isError, tapPremium, unlock, welcomeGifts } from '@/lib/api';
import { door as doorRef, type DoorId } from '@/lib/doors';
import { inviteLink, openWhatsApp } from '@/lib/share';
import { useApp } from '@/lib/state';
import { track } from '@/lib/track';
import { colors } from '@/theme';

// Prototype paywall ("fake door"): real prices, but a tap only records the choice and gives the couple
// Premium for the closed test. No card, no Pix, nothing is charged. Real checkout comes after the test.

type Plan = { id: string; title: string; price: string; note: string; badge?: string };

const PLANS: Plan[] = [
  { id: 'anual', title: 'Anual', price: 'R$ 59,90/ano', note: '3 dias grátis · dá R$ 4,99 por mês', badge: 'Mais escolhido' },
  { id: 'mensal', title: 'Mensal', price: 'R$ 14,90/mês', note: 'Cancele quando quiser' },
  { id: 'pix_ano', title: '1 ano no Pix', price: 'R$ 59,90', note: 'Pagamento único, sem renovação' },
];
const GIFT: Plan = { id: 'presente_ano', title: '1 ano de presente', price: 'R$ 59,90', note: 'No Pix. A gente avisa no WhatsApp de um jeito bonito.', badge: 'Presente' };
const OFFER: Plan = { id: 'oferta', title: 'Anual com desconto', price: 'R$ 39,90 no 1º ano', note: 'Só agora, só uma vez' };

const PERKS: [IconName, string, string][] = [
  ['flame', 'Modo Picante liberado', 'Toda noite, quando os dois toparem.'],
  ['wine', 'Modo encontro completo', 'Todas as perguntas pra noite de vocês, sem limite.'],
  ['sparkles', 'Baralhos novos todo mês', 'Sonhos, planos, à distância, e muito mais.'],
  ['calendar', 'Retrospectiva do mesversário', 'Um resumo do mês de vocês, escrito a partir das respostas.'],
  ['together', 'Um paga, os dois usam', 'Vale pro casal, nos dois celulares.'],
];

export default function Paywall() {
  const { from, door, key } = useLocalSearchParams<{ from?: string; door?: string; key?: string }>();
  const { state, setState } = useApp();
  const onboarding = from === 'onboarding';
  const gifting = from === 'gift';
  const single = from === 'door' && door ? doorRef(door as DoorId, state, key) : null;
  const SINGLE: Plan | null = single ? { id: 'single', title: single.title, price: 'R$ 4,90', note: 'Só desta vez, no Pix' } : null;
  const plans = gifting ? [GIFT, ...PLANS] : SINGLE ? [SINGLE, ...PLANS] : PLANS;
  const [pick, setPick] = useState(plans[0].id);
  const [mode, setMode] = useState<'plans' | 'gifts' | 'done'>('plans');
  const [busy, setBusy] = useState(false);
  // The onboarding wall is hard: the close button only shows after a few seconds (Candle does the same).
  const [canClose, setCanClose] = useState(!onboarding);
  const partner = state.couple?.partnerName || 'seu amor';

  useEffect(() => { track('paywall_view', { from: from ?? 'unknown', door: door ?? null }); }, [from, door]);
  useEffect(() => {
    if (!onboarding) return;
    const t = setTimeout(() => setCanClose(true), 4000);
    return () => clearTimeout(t);
  }, [onboarding]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const close = async () => {
    track('paywall_close', { from: from ?? 'unknown', mode });
    if (mode === 'plans' && onboarding && !state.couple?.giftsGiven) {
      setState(await welcomeGifts());
      track('gifts_view');
      setMode('gifts');
      return;
    }
    leave();
  };

  const buy = async (plan: string) => {
    setBusy(true);
    try {
      if (plan === 'single' && single) {
        const r = await unlock(single.door, single.key, 'buy');
        if (!isError(r)) setState(r);
      } else {
        setState(await tapPremium(plan));
      }
      setMode('done');
    } finally {
      setBusy(false);
    }
  };

  const giftUntil = state.couple?.giftsUntil ? new Date(state.couple.giftsUntil).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) : 'daqui a 7 dias';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Ribbon height={240} />
      <ScrollView contentContainerStyle={{ padding: 22, gap: 16, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        {mode === 'plans' && (
          <Pressable onPress={close} disabled={!canClose} accessibilityRole="button" accessibilityLabel="Fechar" style={{ alignSelf: 'flex-end', padding: 6, opacity: canClose ? 1 : 0 }}>
            <Icon name="x" size={22} color={colors.text} />
          </Pressable>
        )}

        {mode === 'plans' && (
          <>
            <View style={{ height: 56 }} />
            <Over>{gifting ? 'Presente' : single ? 'Só esta vez' : 'Grudados Premium'}</Over>
            <H size={32}>
              {gifting ? `Dê o Grudados de presente pra ${partner}` : single ? single.title : `Tudo liberado pra você e ${partner}`}
            </H>
            {single && <Muted>{single.teaser}</Muted>}
            <View style={{ gap: 14, marginVertical: 6 }}>
              {PERKS.map(([e, t, d]) => (
                <View key={t} style={{ flexDirection: 'row', gap: 14 }}>
                  <View style={{ paddingTop: 2 }}><Icon name={e} size={20} color={colors.accent} /></View>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontWeight: '600' }}>{t}</T>
                    <Muted>{d}</Muted>
                  </View>
                </View>
              ))}
            </View>
            <View style={{ gap: 10 }}>
              {plans.map((p) => {
                const on = pick === p.id;
                return (
                  <Pressable key={p.id} onPress={() => setPick(p.id)} accessibilityRole="radio">
                    <Card style={{ borderWidth: on ? 2 : 1, borderColor: on ? colors.cta : colors.hair, padding: on ? 15 : 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: on ? 6 : 1.5, borderColor: on ? colors.cta : colors.muted }}>
                      </View>
                      <View style={{ flex: 1 }}>
                        <T style={{ fontWeight: '600' }}>{p.title}</T>
                        <Muted style={{ fontSize: 13 }}>{p.note}</Muted>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        {p.badge && <T style={{ fontSize: 10.5, color: colors.accent, fontWeight: '700', letterSpacing: 1 }}>{p.badge.toUpperCase()}</T>}
                        <T style={{ fontWeight: '700' }}>{p.price}</T>
                      </View>
                    </Card>
                  </Pressable>
                );
              })}
            </View>
            <Button label={pick === 'anual' ? 'Começar 3 dias grátis' : pick === 'presente_ano' ? 'Dar de presente' : 'Continuar'} busy={busy} onPress={() => buy(pick)} />
            <Muted style={{ textAlign: 'center', fontSize: 13 }}>Teste fechado: nada é cobrado agora.</Muted>
          </>
        )}

        {mode === 'gifts' && (
          <View style={{ gap: 16, paddingTop: 30 }}>
            <View style={{ alignSelf: 'center', flexDirection: 'row', gap: 10 }}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={{ width: 56, height: 56, borderRadius: 16, borderWidth: 1, borderColor: colors.hair, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name="gift" size={26} color={colors.accent} />
                </View>
              ))}
            </View>
            <H size={30} style={{ textAlign: 'center' }}>3 presentes pra vocês começarem</H>
            <T style={{ textAlign: 'center', fontSize: 17, color: colors.muted }}>
              Usem pra abrir o que quiserem: uma noite no Modo Picante, ir mais fundo numa pergunta, salvar a sequência. Valem até {giftUntil}.
            </T>
            <Button label="Começar" onPress={leave} />
            <Pressable onPress={() => buy(OFFER.id)} accessibilityRole="button">
              <Card style={{ alignItems: 'center', gap: 4 }}>
                <Muted>Ou o Premium inteiro, só agora:</Muted>
                <T style={{ fontWeight: '700' }}><T style={{ textDecorationLine: 'line-through', color: colors.muted, fontWeight: '400' }}>R$ 59,90</T>  R$ 39,90 no 1º ano</T>
              </Card>
            </Pressable>
          </View>
        )}

        {mode === 'done' && (
          <View style={{ gap: 16, paddingTop: 40, alignItems: 'center' }}>
            {gifting ? <Icon name="gift" size={44} color={colors.accent} /> : <Mark size={48} />}
            <H size={30} style={{ textAlign: 'center' }}>{gifting ? `Presente pronto pra ${partner}!` : single ? 'Liberado pros dois!' : 'Premium liberado pros dois!'}</H>
            <T style={{ textAlign: 'center', fontSize: 17, color: colors.muted }}>
              Como vocês estão no teste fechado do Grudados, não cobramos nada: é presente nosso. Obrigado por topar!
            </T>
            {gifting && state.couple && (
              <Button kind="wa" label={`Contar pra ${partner} no WhatsApp`} style={{ alignSelf: 'stretch' }}
                onPress={() => openWhatsApp(`Te dei um presente 🎁 1 ano de Grudados pra gente, com tudo liberado 💛 ${state.couple!.paired && typeof window !== 'undefined' ? window.location.origin : inviteLink(state.couple!.code)}`, 'gift')} />
            )}
            <Button label="Continuar" onPress={leave} style={{ alignSelf: 'stretch' }} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

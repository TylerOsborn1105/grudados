import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, H, Mark, Muted, T } from '@/components/ui';
import { tapPremium } from '@/lib/api';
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
const TONIGHT: Plan = { id: 'noite', title: 'Só hoje à noite', price: 'R$ 4,90', note: 'Modo encontro liberado por 24 horas, no Pix' };
const OFFER: Plan = { id: 'oferta', title: 'Anual com desconto', price: 'R$ 39,90 no 1º ano', note: 'Só agora, só uma vez' };

const PERKS = [
  ['🕯️', 'Modo encontro completo', 'Todas as perguntas pra noite de vocês, sem limite.'],
  ['✨', 'Baralhos novos todo mês', 'Sonhos, planos, à distância, e muito mais.'],
  ['🎉', 'Retrospectiva do mesversário', 'Um resumo do mês de vocês, escrito a partir das respostas.'],
  ['💛', 'Um paga, os dois usam', 'Vale pro casal, nos dois celulares.'],
];

export default function Paywall() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { state, setState, profile, updateProfile } = useApp();
  const fromDeck = from === 'deck';
  const [pick, setPick] = useState(fromDeck ? TONIGHT.id : 'anual');
  const [mode, setMode] = useState<'plans' | 'offer' | 'done'>('plans');
  const [busy, setBusy] = useState(false);
  const partner = state.couple?.partnerName || 'seu amor';

  useEffect(() => { track('paywall_view', { from: from ?? 'unknown' }); }, [from]);

  const close = async () => {
    if (mode === 'plans' && from === 'onboarding' && !profile.offerSeen) {
      await updateProfile({ offerSeen: true });
      track('offer_view');
      setMode('offer');
      return;
    }
    track('paywall_close', { from: from ?? 'unknown', mode });
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const buy = async (plan: string) => {
    setBusy(true);
    try {
      setState(await tapPremium(plan));
      setMode('done');
    } finally {
      setBusy(false);
    }
  };

  const plans = fromDeck ? [TONIGHT, ...PLANS] : PLANS;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 22, gap: 16, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        {mode !== 'done' && (
          <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Fechar" style={{ alignSelf: 'flex-end', padding: 6 }}>
            <T style={{ fontSize: 22, color: colors.muted }}>✕</T>
          </Pressable>
        )}

        {mode === 'plans' && (
          <>
            <Mark size={40} />
            <H size={30}>{fromDeck ? 'A noite tá só começando 🕯️' : `Grudados Premium pra você e ${partner}`}</H>
            <View style={{ gap: 12 }}>
              {PERKS.map(([e, t, d]) => (
                <View key={t} style={{ flexDirection: 'row', gap: 12 }}>
                  <T style={{ fontSize: 22 }}>{e}</T>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontWeight: '700' }}>{t}</T>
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
                    <Card style={{ borderWidth: 2, borderColor: on ? colors.accent : colors.line, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? colors.accent : colors.line, alignItems: 'center', justifyContent: 'center' }}>
                        {on && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent }} />}
                      </View>
                      <View style={{ flex: 1 }}>
                        <T style={{ fontWeight: '700' }}>{p.title}</T>
                        <Muted style={{ fontSize: 13 }}>{p.note}</Muted>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        {p.badge && <T style={{ fontSize: 11, color: colors.gold, fontWeight: '800' }}>{p.badge.toUpperCase()}</T>}
                        <T style={{ fontWeight: '800' }}>{p.price}</T>
                      </View>
                    </Card>
                  </Pressable>
                );
              })}
            </View>
            <Button label={pick === 'anual' ? 'Começar 3 dias grátis' : 'Continuar'} busy={busy} onPress={() => buy(pick)} />
            <Muted style={{ textAlign: 'center', fontSize: 13 }}>Teste fechado: nada é cobrado agora.</Muted>
          </>
        )}

        {mode === 'offer' && (
          <View style={{ gap: 16, paddingTop: 30 }}>
            <T style={{ fontSize: 44, textAlign: 'center' }}>🎁</T>
            <H size={30} style={{ textAlign: 'center' }}>Espera! Um presente pra vocês dois</H>
            <Card style={{ alignItems: 'center', gap: 6, borderColor: colors.accent, borderWidth: 2 }}>
              <Muted style={{ textDecorationLine: 'line-through' }}>R$ 59,90</Muted>
              <T style={{ fontSize: 34, fontWeight: '800', color: colors.accent }}>R$ 39,90</T>
              <T>no primeiro ano · vale pro casal</T>
            </Card>
            <Button label="Quero o desconto" busy={busy} onPress={() => buy(OFFER.id)} />
            <Pressable onPress={close}><Muted style={{ textAlign: 'center' }}>Agora não</Muted></Pressable>
          </View>
        )}

        {mode === 'done' && (
          <View style={{ gap: 16, paddingTop: 40, alignItems: 'center' }}>
            <T style={{ fontSize: 48 }}>💛</T>
            <H size={30} style={{ textAlign: 'center' }}>Premium liberado pros dois!</H>
            <T style={{ textAlign: 'center', fontSize: 17, color: colors.muted }}>
              Como vocês estão no teste fechado do Grudados, não cobramos nada: o Premium é presente nosso. Obrigado por topar!
            </T>
            <Button label="Continuar" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={{ alignSelf: 'stretch' }} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

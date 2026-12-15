import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, H, Icon, Mark, Muted, Over, Ribbon, T, type IconName } from '@/components/ui';
import { isError, planAdd, tapPremium, unlock, welcomeGifts, type State } from '@/lib/api';
import { door as doorRef, NIGHT_DOORS, PRICE, PRICE_NIGHT, type DoorId } from '@/lib/doors';
import { inviteLink, openWhatsApp } from '@/lib/share';
import { useApp } from '@/lib/state';
import { track } from '@/lib/track';
import { colors } from '@/theme';

// Prototype paywall ("fake door"): real prices, but a tap only records the choice and gives the couple
// Premium for the closed test. No card, no Pix, nothing is charged. Real checkout comes after the test.

type Plan = { id: string; title: string; price: string; note: string; badge?: string; each?: string };
type Method = 'card' | 'pix';

// Pix is how most of Brazil pays, so it gets equal billing with the card trial: a Cartão / Pix switch,
// two plans each. Per-person prices because the person deciding is paying for two.
const YEARLY: Plan = { id: 'anual', title: 'Anual', price: 'R$ 4,99/mês', note: '3 dias grátis · depois R$ 59,90 por ano', badge: 'Mais escolhido', each: 'R$ 2,50 por pessoa' };
const BY_METHOD: Record<Method, Plan[]> = {
  card: [YEARLY, { id: 'mensal', title: 'Mensal', price: 'R$ 14,90/mês', note: 'Cancele quando quiser' }],
  pix: [
    { id: 'pix_ano', title: '1 ano no Pix', price: 'R$ 59,90', note: 'Pagamento único, sem renovação', badge: 'Mais escolhido', each: 'R$ 2,50 por pessoa/mês' },
    { id: 'vitalicio', title: 'Pra sempre', price: 'R$ 99,90', note: 'Uma vez só, no Pix. Nunca mais paga.' },
  ],
};
const GIFT: Plan = { id: 'presente_ano', title: '1 ano de presente', price: 'R$ 59,90', note: 'No Pix. A gente avisa no WhatsApp de um jeito bonito.', badge: 'Presente' };
const OFFER: Plan = { id: 'oferta', title: 'Anual com desconto', price: 'R$ 39,90 no 1º ano', note: 'Só agora, só uma vez' };

// Concrete over categories: each perk shows a real card, so they can picture the moment they're paying for.
const PERKS: [IconName, string, string][] = [
  ['flame', 'Modo Picante, os 3 níveis', '"Qual lembrança nossa ainda te dá frio na barriga?"'],
  ['waves', 'Ir mais fundo, todo dia', '"O que você sentiu lendo a minha resposta?"'],
  ['wine', 'Modo encontro + um baralho novo todo mês', '"Se a gente voltasse ao primeiro encontro, o que você faria diferente?"'],
  ['calendar', 'Retrospectiva de cada mesversário', 'O mês de vocês, a partir das respostas dos dois.'],
  ['together', 'Um paga, os dois usam', 'Vale pro casal, nos dois celulares.'],
];
/** The button says exactly what happens and what it costs. */
function ctaLabel(id: string, price: string) {
  switch (id) {
    case 'anual': return 'Começar 3 dias grátis';
    case 'mensal': return 'Assinar por R$ 14,90/mês';
    case 'pix_ano': return 'Pagar R$ 59,90 no Pix';
    case 'vitalicio': return 'Pagar R$ 99,90 no Pix';
    case 'presente_ano': return 'Dar de presente · R$ 59,90';
    case 'oferta': return 'Pegar por R$ 39,90';
    case 'night': return 'Abrir a noite · R$ 9,90';
    default: return `Abrir por ${price}`;
  }
}

const REVEAL_OFFER: Plan = { id: 'oferta', title: 'Anual, 1º ano', price: 'R$ 39,90', note: 'Só hoje · depois R$ 59,90 por ano', badge: 'Só hoje', each: 'R$ 1,66 por pessoa/mês' };

export default function Paywall() {
  const { from, door, key } = useLocalSearchParams<{ from?: string; door?: string; key?: string }>();
  const { state, setState } = useApp();
  const onboarding = from === 'onboarding';
  const gifting = from === 'gift';
  const single = from === 'door' && door ? doorRef(door as DoorId, state, key) : null;
  const big = single?.door === 'year' || single?.door === 'night';
  const SINGLE: Plan | null = single ? { id: 'single', title: single.title, price: big ? PRICE_NIGHT : PRICE, note: single.door === 'year' ? 'Uma vez, no Pix. É de vocês pra sempre.' : 'Só desta vez · Pix ou cartão' } : null;
  // Noite completa: offered next to any of the three night doors, as the obvious upgrade over R$4,90.
  const NIGHT: Plan | null = single && NIGHT_DOORS.includes(single.door)
    ? { id: 'night', title: 'Noite completa', price: PRICE_NIGHT, note: 'Picante, todos os baralhos e Ir mais fundo, esta noite', badge: 'Melhor noite' } : null;
  const [method, setMethod] = useState<Method>('card');
  const revealing = from === 'reveal';
  const head = [gifting ? GIFT : null, revealing ? REVEAL_OFFER : null, SINGLE, NIGHT].filter(Boolean) as Plan[];
  const plans = [...head, ...BY_METHOD[method]];
  const [pick, setPick] = useState(plans[0].id);
  const switchTo = (m: Method) => {
    if (m === method) return;
    track('pay_method', { method: m, from: from ?? 'unknown' });
    setMethod(m);
    if (!head.some((p) => p.id === pick)) setPick(BY_METHOD[m][0].id);
  };
  const split = () => {
    track('split_tap', { from: from ?? 'unknown' });
    const link = state.couple?.paired && typeof window !== 'undefined' ? window.location.origin : state.couple ? inviteLink(state.couple.code) : '';
    openWhatsApp(`Amor, bora pegar o Grudados Premium juntos? Dá R$ 29,95 pra cada no ano e libera tudo pros dois 💛 ${link}`, 'split');
  };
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
      if ((plan === 'single' || plan === 'night') && single) {
        const r = await unlock(plan === 'night' ? 'night' : single.door, single.key, 'buy');
        if (!isError(r)) setState(r);
      } else {
        setState(await tapPremium(plan));
      }
      setMode('done');
    } finally {
      setBusy(false);
    }
  };

  const nGifts = state.couple?.gifts ?? (state.couple?.paired ? 3 : 2);
  const giftUntil = state.couple?.giftsUntil ? new Date(state.couple.giftsUntil).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) : 'daqui a 7 dias';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Ribbon height={240} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 22, gap: 16, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        {mode === 'plans' && (
          <Pressable onPress={close} disabled={!canClose} accessibilityRole="button" accessibilityLabel="Fechar" style={{ alignSelf: 'flex-end', padding: 6, opacity: canClose ? 1 : 0 }}>
            <Icon name="x" size={22} color={colors.text} />
          </Pressable>
        )}

        {mode === 'plans' && (
          <>
            <View style={{ height: 24 }} />
            <Over>{gifting ? 'Presente' : single ? 'Só esta vez' : onboarding ? 'Sua resposta tá guardada' : revealing ? 'A primeira de muitas' : 'Grudados Premium'}</Over>
            <H size={32}>
              {gifting ? `Dê o Grudados de presente pra ${partner}` : single ? single.title : `Tudo liberado pra você e ${partner}`}
            </H>
            {single && <Muted>{single.teaser}</Muted>}
            <Proof s={state} />
            {!single && <View style={{ gap: 14, marginVertical: 6 }}>
              {PERKS.map(([e, t, d]) => (
                <View key={t} style={{ flexDirection: 'row', gap: 14 }}>
                  <View style={{ paddingTop: 2 }}><Icon name={e} size={20} color={colors.accent} /></View>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontWeight: '600' }}>{t}</T>
                    <Muted>{d}</Muted>
                  </View>
                </View>
              ))}
            </View>}
            <View style={{ gap: 10 }}>
              {plans.map((p, idx) => {
                const on = pick === p.id;
                return (
                  <Fragment key={p.id}>
                  {idx === head.length && (head.length > 0 ? <Over style={{ marginTop: 8 }}>Ou tudo liberado, sempre</Over> : null)}
                  {idx === head.length && (
                    <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.hair, padding: 4 }}>
                    {(['card', 'pix'] as Method[]).map((m) => {
                      const on = method === m;
                      return (
                        <Pressable key={m} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => switchTo(m)}
                          style={{ flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, backgroundColor: on ? colors.cta : 'transparent' }}>
                          {m === 'card' && <Icon name="card" size={18} color={on ? colors.ctaInk : colors.text} />}
                          <T style={{ fontWeight: '600', color: on ? colors.ctaInk : colors.text }}>{m === 'card' ? 'Cartão' : 'Pix'}</T>
                        </Pressable>
                      );
                    })}
                  </View>
                  )}
                  <Pressable onPress={() => setPick(p.id)} accessibilityRole="radio">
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
                        {p.each && <Muted style={{ fontSize: 12 }}>{p.each}</Muted>}
                      </View>
                    </Card>
                  </Pressable>
                  </Fragment>
                );
              })}
            </View>
            {pick === 'anual' && <Trial />}
            {!single && !gifting && state.couple && (
              <Pressable onPress={split} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
                <Muted style={{ textAlign: 'center', textDecorationLine: 'underline' }}>Dividir com {partner}: R$ 29,95 pra cada</Muted>
              </Pressable>
            )}
            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center' }}>
              <Icon name="shield" size={16} color={colors.muted} />
              <Muted style={{ fontSize: 13 }}>Pagamento seguro · 7 dias pra pedir reembolso</Muted>
            </View>
            <Muted style={{ textAlign: 'center', fontSize: 12 }}>Sem taxa extra: o preço é esse. Na fatura aparece GRUDADOS.</Muted>
            <Muted style={{ textAlign: 'center', fontSize: 13 }}>Teste fechado: nada é cobrado agora.</Muted>
          </>
        )}

        {mode === 'gifts' && (
          <View style={{ gap: 16, paddingTop: 30 }}>
            <View style={{ alignSelf: 'center', flexDirection: 'row', gap: 10 }}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={{ width: 56, height: 56, borderRadius: 16, borderWidth: 1, borderStyle: i < nGifts ? 'solid' : 'dashed', borderColor: i < nGifts ? colors.hair : colors.muted, backgroundColor: i < nGifts ? colors.surface : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={i < nGifts ? 'gift' : 'lock'} size={i < nGifts ? 26 : 20} color={i < nGifts ? colors.accent : colors.muted} />
                </View>
              ))}
            </View>
            <H size={30} style={{ textAlign: 'center' }}>{nGifts} presentes pra vocês começarem</H>
            <T style={{ textAlign: 'center', fontSize: 17, color: colors.muted }}>
              Usem pra abrir o que quiserem: uma noite no Modo Picante, ir mais fundo numa pergunta, salvar a sequência. É só tocar num cadeado e escolher “Usar 1 presente”. Valem até {giftUntil}.
              {!state.couple?.paired ? ` E tem mais 1 esperando: ele chega quando ${partner} entrar.` : ''}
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
            {!gifting && !single && state.couple?.paired && <PickNight p={partner} />}
            <Button label="Continuar" onPress={leave} style={{ alignSelf: 'stretch' }} />
          </View>
        )}
      </ScrollView>
      {mode === 'plans' && (
        // Sticky: the buy button is always on screen, with the exact price on it. No scrolling to find it.
        <View style={{ borderTopWidth: 1, borderColor: colors.hair, backgroundColor: colors.bg, paddingHorizontal: 22, paddingTop: 12, paddingBottom: 14, gap: 6 }}>
          <View style={{ maxWidth: 480, width: '100%', alignSelf: 'center', gap: 6 }}>
            <Button label={ctaLabel(pick, plans.find((x) => x.id === pick)?.price ?? '')} busy={busy} onPress={() => buy(pick)} />
            <Muted style={{ textAlign: 'center', fontSize: 12 }}>
              {pick === 'anual' ? 'Nada é cobrado hoje · a gente avisa antes · cancele em 2 toques' : pick === 'mensal' ? 'Cancele quando quiser, em 2 toques' : 'Pagamento único · sem renovação'}
            </Muted>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

/** Candle-style trial timeline: the fear is "I'll forget and get charged", so say exactly when and that we warn first. */
function Trial() {
  const rows: [IconName, string, string][] = [
    ['lock', 'Hoje', 'Tudo liberado pros dois. Nada é cobrado.'],
    ['bell', 'Dia 2', 'A gente te avisa que o teste tá acabando.'],
    ['calendar', 'Dia 3', 'Começa o anual: R$ 59,90. Cancele antes em 2 toques, em Ajustes.'],
  ];
  return (
    <Card style={{ gap: 12 }}>
      {rows.map(([i, t, d], k) => (
        <View key={t} style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: k === 0 ? colors.cta : colors.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={i} size={16} color={k === 0 ? colors.ctaInk : colors.accent} />
          </View>
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: '600' }}>{t}</T>
            <Muted style={{ fontSize: 13 }}>{d}</Muted>
          </View>
        </View>
      ))}
    </Card>
  );
}

/** Proof on the wall: they already show up for each other, so Premium isn't a bet on a partner who won't. */
function Proof({ s }: { s: State }) {
  const n = s.daysTogether ?? 0;
  const c = s.couple;
  if (n < 2 || !c || !s.today) return null;
  const total = Math.max(n, Math.round((Date.parse(`${s.today.day}T12:00:00Z`) - Date.parse(`${c.createdDay}T12:00:00Z`)) / 864e5) + 1);
  if (n / total < 0.5) return null; // only when it's actually good news
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <Icon name="heart" size={18} color={colors.accent} />
      <T style={{ fontWeight: '600', flex: 1 }}>Vocês já responderam juntos {n} de {total} dias.</T>
    </View>
  );
}

const isoLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Trial kickoff: a trial with nothing planned ends in a cancel, so the first thing Premium does is put a night on the calendar. */
function PickNight({ p }: { p: string }) {
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const now = new Date();
  const days = [0, 1, 2].map((k) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + k));
  const label = (d: Date, k: number) => (k === 0 ? 'Hoje' : k === 1 ? 'Amanhã' : d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '').replace(/^./, (x) => x.toUpperCase()));
  const pick = async (d: Date, k: number) => {
    setBusy(true);
    try {
      const r = await planAdd('Noite a dois no Grudados', isoLocal(d));
      if (Array.isArray(r)) { setDone(label(d, k)); track('trial_night', { in_days: k }); }
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card style={{ gap: 10, alignSelf: 'stretch' }}>
      <T style={{ fontWeight: '700' }}>{done ? `Marcado: ${done.toLowerCase()} é noite de vocês.` : `Escolham a noite de vocês`}</T>
      <Muted>{done ? `Tá na contagem do Hoje. Avisa ${p}!` : `Modo encontro, Picante e Ir mais fundo, numa noite só de vocês.`}</Muted>
      {!done && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {days.map((d, k) => (
            <Pressable key={k} disabled={busy} onPress={() => void pick(d, k)} accessibilityRole="button"
              style={{ flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.hair, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
              <T style={{ fontWeight: '600', fontSize: 14 }}>{label(d, k)}</T>
            </Pressable>
          ))}
        </View>
      )}
    </Card>
  );
}

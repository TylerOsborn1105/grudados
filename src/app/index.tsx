import { Link, Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, H, Muted, T } from '@/components/ui';
import { guessFor, isGuessDay, parseGuess } from '@/content/doors';
import { DAILY } from '@/content/questions';
import { answer, history, isError, react, type HistoryDay, type State } from '@/lib/api';
import { door as doorRef, doorOfTheDay, giftSeason, isOpen, openDoor, type DoorRef } from '@/lib/doors';
import { daysSince, monthsLabel, nextMesversario } from '@/lib/dates';
import { DEMO, demo } from '@/lib/demo';
import { inviteLink, openWhatsApp } from '@/lib/share';
import { useApp } from '@/lib/state';
import { takePendingDoor, track } from '@/lib/track';
import { shareWallpaper } from '@/lib/wallpaper';
import { enablePush, nudge, pushState, shouldAsk, snoozeAsk, type PushState } from '@/lib/webpush';
import { colors } from '@/theme';

const REACTIONS = ['❤️', '😂', '🥹', '😮', '🔥'];

function Bubble({ who, text, mine, reaction }: { who: string; text: string; mine?: boolean; reaction?: string | null }) {
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '88%', gap: 4 }}>
      <Muted style={{ textAlign: mine ? 'right' : 'left', fontSize: 13 }}>{who}</Muted>
      <View style={{ backgroundColor: mine ? colors.me : colors.them, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14 }}>
        <T selectable>{text}</T>
      </View>
      {reaction ? <T style={{ alignSelf: mine ? 'flex-start' : 'flex-end', fontSize: 20, marginTop: -10 }}>{reaction}</T> : null}
    </View>
  );
}

function Counter({ s }: { s: State }) {
  const c = s.couple!;
  const days = daysSince(c.startedOn);
  const mes = nextMesversario(c.startedOn);
  return (
    <Card style={{ alignItems: 'center', gap: 4, paddingVertical: 22 }}>
      <Muted>{s.me?.name} & {c.partnerName}</Muted>
      {days !== null ? (
        <>
          <T style={{ fontSize: 44, lineHeight: 50, fontWeight: '800', color: colors.accent }}>{days.toLocaleString('pt-BR')}</T>
          <T style={{ fontWeight: '600' }}>dias juntos</T>
          {mes && (
            <Muted style={{ marginTop: 4 }}>
              {mes.inDays === 0 ? `Hoje é mesversário de ${monthsLabel(mes.months)}! 🎉` : `Mesversário de ${monthsLabel(mes.months)} em ${mes.inDays} ${mes.inDays === 1 ? 'dia' : 'dias'}`}
            </Muted>
          )}
        </>
      ) : (
        <H size={24}>Grudados 💛</H>
      )}
      {!!s.streak && s.streak > 0 && (
        <View style={{ marginTop: 10, backgroundColor: colors.surfaceHigh, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
          <T style={{ fontWeight: '700', fontSize: 14 }}>🔥 {s.streak} {s.streak === 1 ? 'dia' : 'dias'} seguidos</T>
        </View>
      )}
    </Card>
  );
}

function Invite({ s }: { s: State }) {
  const c = s.couple!;
  const p = c.partnerName || 'seu amor';
  const share = () => {
    track('invite_share');
    openWhatsApp(`Baixei um app pra gente: uma pergunta por dia, e você só vê a minha resposta quando responder a sua 👀💛 ${inviteLink(c.code)}`, 'invite');
    if (DEMO) void demo('demo_partner_join', {});
  };
  return (
    <Card style={{ gap: 10, backgroundColor: colors.accentSoft, borderColor: colors.accentSoft }}>
      <T style={{ fontWeight: '700', fontSize: 17 }}>Falta {p} entrar</T>
      <Muted>Mande o convite. Quando {p} entrar, vocês respondem juntos todo dia.</Muted>
      <Button kind="wa" label={`Chamar ${p} no WhatsApp`} onPress={share} />
      {DEMO && <Muted style={{ fontSize: 12 }}>Demonstração: {p} entra sozinho(a) uns segundos depois.</Muted>}
    </Card>
  );
}

function Today({ s }: { s: State }) {
  const { setState } = useApp();
  const c = s.couple!;
  const t = s.today!;
  const p = c.partnerName || 'Seu amor';
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const guessDay = isGuessDay(t.q);
  const g = guessDay ? guessFor(t.q) : null;
  const q = g ? g.q : DAILY[t.q % DAILY.length];
  const [pickMe, setPickMe] = useState<number | null>(null);
  const [pickGuess, setPickGuess] = useState<number | null>(null);

  const send = async () => {
    setBusy(true);
    try {
      const r = await answer(g ? JSON.stringify({ me: pickMe, guess: pickGuess }) : text);
      if (!isError(r)) {
        setState(r);
        setText('');
        nudge('answered');
      }
    } finally {
      setBusy(false);
    }
  };

  const poke = () => {
    track('poke');
    nudge('poke');
    const link = c.paired ? (typeof window !== 'undefined' ? window.location.origin : '') : inviteLink(c.code);
    openWhatsApp(`Respondi a pergunta de hoje no Grudados 👀 Responde pra ver a minha: ${link}`, 'poke');
  };

  return (
    <Card style={{ gap: 14 }}>
      <Muted style={{ textTransform: 'uppercase', letterSpacing: 1, fontSize: 12, fontWeight: '700' }}>{g ? `Dia de adivinhar · você conhece ${p}?` : 'Pergunta de hoje'}</Muted>
      <H size={24}>{q}</H>

      {!t.mine && (
        <>
          {c.paired && (
            <T style={{ color: t.partnerAnswered ? colors.accent : colors.muted, fontWeight: t.partnerAnswered ? '700' : '400' }}>
              {t.partnerAnswered ? `🔒 ${p} já respondeu. Responda pra ver.` : `${p} ainda não respondeu.`}
            </T>
          )}
          {g ? (
            <View style={{ gap: 10 }}>
              <T style={{ fontWeight: '700' }}>Sua resposta</T>
              <Options options={g.options} value={pickMe} onPick={setPickMe} />
              <T style={{ fontWeight: '700', marginTop: 6 }}>E {p}, vai responder o quê?</T>
              <Options options={g.options} value={pickGuess} onPick={setPickGuess} />
              <Button label="Responder" disabled={pickMe === null || pickGuess === null} busy={busy} onPress={send} />
            </View>
          ) : (
            <>
              <TextInput
                value={text} onChangeText={setText} multiline maxLength={1000} placeholder="Sua resposta…"
                style={{ minHeight: 90, backgroundColor: colors.bg, borderRadius: 14, padding: 14, fontSize: 17, color: colors.text, textAlignVertical: 'top' }}
              />
              <Button label="Responder" disabled={!text.trim()} busy={busy} onPress={send} />
            </>
          )}
        </>
      )}

      {t.mine && !t.partner && (
        <>
          <Bubble who="Você" text={g ? g.options[parseGuess(t.mine)?.me ?? 0] : t.mine} mine />
          <View style={{ backgroundColor: colors.surfaceHigh, borderRadius: 16, padding: 16, alignItems: 'center', gap: 4 }}>
            <T style={{ fontSize: 26 }}>🔒</T>
            <T style={{ fontWeight: '700' }}>{c.paired ? `Esperando ${p} responder` : `${p} ainda não entrou`}</T>
            <Muted style={{ textAlign: 'center' }}>As duas respostas aparecem quando vocês dois responderem.</Muted>
          </View>
          {c.paired && <Button kind="wa" label={`Cutucar ${p} no WhatsApp`} onPress={poke} />}
          <HeadsUp p={p} />
        </>
      )}

      {t.mine && t.partner && (
        <>
          {g ? <GuessReveal s={s} /> : (
            <>
              <Bubble who="Você" text={t.mine} mine reaction={t.partnerReaction} />
              <Bubble who={p} text={t.partner} reaction={t.myReaction} />
            </>
          )}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
            {REACTIONS.map((e) => (
              <Pressable key={e} accessibilityRole="button" onPress={async () => { track('react', { e }); setState(await react(e)); }}
                style={{ padding: 8, borderRadius: 999, backgroundColor: t.myReaction === e ? colors.accentSoft : 'transparent' }}>
                <T style={{ fontSize: 24 }}>{e}</T>
              </Pressable>
            ))}
          </View>
          <DoorTeaser d={doorOfTheDay(s)} s={s} />
          <Muted style={{ textAlign: 'center' }}>Amanhã tem pergunta nova 💛</Muted>
        </>
      )}
    </Card>
  );
}


function Options({ options, value, onPick }: { options: string[]; value: number | null; onPick: (i: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map((o, i) => (
        <Pressable key={o} accessibilityRole="radio" onPress={() => onPick(i)}
          style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: value === i ? colors.accent : colors.line, backgroundColor: value === i ? colors.accent : colors.surface }}>
          <T style={{ color: value === i ? colors.accentInk : colors.text, fontSize: 15 }}>{o}</T>
        </Pressable>
      ))}
    </View>
  );
}

function GuessReveal({ s }: { s: State }) {
  const t = s.today!;
  const g = guessFor(t.q);
  const p = s.couple?.partnerName || 'Seu amor';
  const me = parseGuess(t.mine);
  const them = parseGuess(t.partner);
  if (!me || !them) return null;
  const iGot = me.guess === them.me;
  const theyGot = them.guess === me.me;
  const hits = Number(iGot) + Number(theyGot);
  return (
    <View style={{ gap: 10 }}>
      <Card style={{ backgroundColor: colors.me, borderColor: colors.me, gap: 4 }}>
        <T><T style={{ fontWeight: '700' }}>Você: </T>{g.options[me.me]}</T>
        <Muted>{p} chutou: {g.options[them.guess]} {theyGot ? '✅' : '❌'}</Muted>
      </Card>
      <Card style={{ backgroundColor: colors.them, borderColor: colors.them, gap: 4 }}>
        <T><T style={{ fontWeight: '700' }}>{p}: </T>{g.options[them.me]}</T>
        <Muted>Você chutou: {g.options[me.guess]} {iGot ? '✅' : '❌'}</Muted>
      </Card>
      <H size={22} style={{ textAlign: 'center' }}>{hits === 2 ? 'Acertaram os dois! Grudados mesmo 💛' : hits === 1 ? '1 de 2. Quase lá 😅' : 'Ninguém acertou 😂 Expliquem-se!'}</H>
    </View>
  );
}

/** The door after the reveal: one tap to the paid next step (or to it, if already open). */
function DoorTeaser({ d, s }: { d: DoorRef; s: State }) {
  const open = d.door !== 'spicy' && isOpen(s, d.door, d.key);
  useEffect(() => { track('door_teaser', { door: d.door }); }, [d.door]);
  return (
    <Pressable accessibilityRole="button" onPress={() => { track('door_tap', { door: d.door, via: 'teaser' }); openDoor(d); }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surfaceHigh, borderRadius: 16, padding: 14 }}>
        <T style={{ fontSize: 28 }}>{d.emoji}</T>
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '700' }}>{d.title}</T>
          <Muted>{d.teaser}</Muted>
        </View>
        <T style={{ color: colors.accent, fontWeight: '800' }}>{open ? 'Abrir' : '🔒'}</T>
      </View>
    </Pressable>
  );
}

function Rescue({ s }: { s: State }) {
  if (!s.rescue || isOpen(s, 'rescue', s.rescue.day)) return null;
  const d = doorRef('rescue', s);
  return (
    <Pressable accessibilityRole="button" onPress={() => { track('door_tap', { door: 'rescue', via: 'banner' }); openDoor(d); }}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderColor: colors.accent, borderWidth: 2 }}>
        <T style={{ fontSize: 28 }}>🧯</T>
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '700' }}>A sequência de {s.rescue.streak} dias caiu ontem</T>
          <Muted>Dá pra salvar hoje. Amanhã já era.</Muted>
        </View>
      </Card>
    </Pressable>
  );
}

function Gifts({ s }: { s: State }) {
  const n = s.couple?.gifts ?? 0;
  if (!n || s.couple?.premium) return null;
  const until = s.couple?.giftsUntil ? new Date(s.couple.giftsUntil).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }) : '';
  return (
    <View style={{ alignSelf: 'center', backgroundColor: colors.accentSoft, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 }}>
      <T style={{ fontWeight: '700', color: colors.accent, fontSize: 14 }}>🎁 {n} {n === 1 ? 'presente' : 'presentes'} pra usar · até {until}</T>
    </View>
  );
}

function GiftBanner({ s }: { s: State }) {
  const season = giftSeason();
  if (!season || s.couple?.premium) return null;
  const p = s.couple?.partnerName || 'seu amor';
  return (
    <Pressable accessibilityRole="button" onPress={() => { track('door_tap', { door: 'gift', via: 'banner' }); router.push({ pathname: '/paywall', params: { from: 'gift' } }); }}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFF6E5', borderColor: colors.gold }}>
        <T style={{ fontSize: 28 }}>{season === 'Natal' ? '🎄' : '💘'}</T>
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '700' }}>Presente de {season} pra {p}</T>
          <Muted>1 ano de Grudados com tudo liberado, no Pix.</Muted>
        </View>
      </Card>
    </Pressable>
  );
}

/** Sunday: the week in numbers, free. The monthly recap is the paid version. */
function Week({ s }: { s: State }) {
  const [days, setDays] = useState<HistoryDay[] | null>(null);
  const sunday = s.today ? new Date(`${s.today.day}T12:00:00`).getDay() === 0 : false;
  useEffect(() => { if (sunday) history().then(setDays).catch(() => {}); }, [sunday]);
  if (!sunday || !days) return null;
  const t0 = new Date(`${s.today!.day}T12:00:00`);
  t0.setDate(t0.getDate() - 7);
  const since = t0.toISOString().slice(0, 10);
  const week = days.filter((d) => d.day > since);
  const both = week.filter((d) => d.partner).length;
  let hits = 0, tries = 0;
  for (const d of week) {
    if (!isGuessDay(d.q)) continue;
    const a = parseGuess(d.mine), b = parseGuess(d.partner);
    if (a && b) { tries += 2; hits += Number(a.guess === b.me) + Number(b.guess === a.me); }
  }
  return (
    <Card style={{ gap: 6 }}>
      <Muted style={{ textTransform: 'uppercase', letterSpacing: 1, fontSize: 12, fontWeight: '700' }}>A semana de vocês</Muted>
      <T>💬 {both} de 7 dias respondidos juntos</T>
      {tries > 0 && <T>🎯 {hits} de {tries} chutes certos</T>}
      {!!s.streak && <T>🔥 Sequência de {s.streak}</T>}
      <Muted>A retrospectiva completa sai no mesversário 🎉</Muted>
    </Card>
  );
}

/** "Me avisa quando responder": web push, the stand-in for a widget. iPhone needs the home-screen app first. */
function HeadsUp({ p }: { p: string }) {
  const [st, setSt] = useState<PushState | null>(null);
  const [ask, setAsk] = useState(false);
  useEffect(() => { if (!DEMO) { pushState().then(setSt); shouldAsk().then(setAsk); } }, []);
  if (!st || !ask || st === 'on' || st === 'unsupported' || st === 'denied') return null;
  if (st === 'install-first') {
    return (
      <View style={{ backgroundColor: colors.surfaceHigh, borderRadius: 16, padding: 14, gap: 6 }}>
        <T style={{ fontWeight: '700' }}>Quer saber na hora quando {p} responder?</T>
        <Muted>No iPhone: toque em Compartilhar ⬆️ e depois em “Adicionar à Tela de Início”. Abra o Grudados pelo ícone e ative os avisos.</Muted>
        <Pressable onPress={() => { void snoozeAsk(); setAsk(false); }}><Muted style={{ textAlign: 'right' }}>Agora não</Muted></Pressable>
      </View>
    );
  }
  return (
    <View style={{ backgroundColor: colors.surfaceHigh, borderRadius: 16, padding: 14, gap: 8 }}>
      <T style={{ fontWeight: '700' }}>Quer saber na hora quando {p} responder?</T>
      <Button kind="soft" label="Me avisa 🔔" onPress={async () => setSt(await enablePush('waiting'))} />
      <Pressable onPress={() => { void snoozeAsk(); setAsk(false); }}><Muted style={{ textAlign: 'center' }}>Agora não</Muted></Pressable>
    </View>
  );
}

export default function Home() {
  const { state, joinCode } = useApp();
  useEffect(() => {
    // Arrived from a "pedir pro amor" link: go straight to that door.
    const d = takePendingDoor();
    if (d && state.couple?.paired) router.push({ pathname: '/porta', params: { door: d.door, ...(d.key ? { key: d.key } : {}) } });
  }, [state.couple?.paired]);
  if (!state.couple) return <Redirect href={joinCode ? '/entrar' : '/comecar'} />;
  if (joinCode && !state.couple.paired) return <Redirect href="/entrar" />;
  const s = state;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      {DEMO && <View style={{ backgroundColor: colors.gold, padding: 6 }}><T style={{ textAlign: 'center', color: '#fff', fontSize: 13 }}>Demonstração: sem servidor, com um par de mentirinha.</T></View>}
      <ScrollView contentContainerStyle={{ padding: 18, gap: 16, maxWidth: 520, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <H size={26}>Grudados</H>
          <Link href="/ajustes" asChild><Pressable accessibilityRole="button" style={{ padding: 6 }}><T style={{ fontSize: 22 }}>⚙︎</T></Pressable></Link>
        </View>
        <Counter s={s} />
        <Gifts s={s} />
        {!s.couple!.paired && <Invite s={s} />}
        <Rescue s={s} />
        <Today s={s} />
        <Week s={s} />
        <GiftBanner s={s} />
        <Pressable onPress={() => router.push('/encontro')} accessibilityRole="button">
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <T style={{ fontSize: 28 }}>🕯️</T>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '700' }}>Modo encontro</T>
              <Muted>Perguntas sem fim pra noite de vocês.</Muted>
            </View>
            {!s.couple!.premium && <T style={{ color: colors.gold, fontWeight: '700', fontSize: 13 }}>PREMIUM</T>}
          </Card>
        </Pressable>
        <Pressable onPress={() => openDoor(doorRef('spicy', s))} accessibilityRole="button">
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <T style={{ fontSize: 28 }}>🔥</T>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '700' }}>Modo Picante</T>
              <Muted>{s.me?.spicy && s.couple!.partnerSpicy ? 'Os dois toparam. Hoje tem?' : s.me?.spicy ? `Esperando ${s.couple!.partnerName || 'seu amor'} topar` : 'Só abre se os dois toparem.'}</Muted>
            </View>
            <T style={{ color: colors.gold, fontWeight: '700', fontSize: 13 }}>18+</T>
          </Card>
        </Pressable>
        <Pressable onPress={() => void shareWallpaper(s)} accessibilityRole="button">
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <T style={{ fontSize: 28 }}>📱</T>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '700' }}>Papel de parede de hoje</T>
              <Muted>Os dias juntos de vocês na tela de bloqueio.</Muted>
            </View>
          </Card>
        </Pressable>
        <Pressable onPress={() => router.push('/nos')} accessibilityRole="button">
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <T style={{ fontSize: 28 }}>📖</T>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '700' }}>Nossas respostas</T>
              <Muted>{s.daysTogether ? `${s.daysTogether} ${s.daysTogether === 1 ? 'pergunta respondida' : 'perguntas respondidas'} juntos` : 'Tudo o que vocês já responderam.'}</Muted>
            </View>
          </Card>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Lock } from '@/components/Lock';
import { Button, Card, Chip, H, Icon, Muted, Over, Row, T } from '@/components/ui';
import { shareYearStory, yearStats } from '@/lib/yearStory';
import { answerText, questionFor } from '@/content/day';
import { DEEPER, isFridayNight, MILESTONE_QS, SPICY, SPICY_LEVELS, spicyFree } from '@/content/doors';
import { history, setSpicy, type HistoryDay, type State } from '@/lib/api';
import { daysSince } from '@/lib/dates';
import { door as doorRef, isOpen, type DoorId } from '@/lib/doors';
import { openWhatsApp } from '@/lib/share';
import { useApp } from '@/lib/state';
import { nudge } from '@/lib/webpush';
import { track } from '@/lib/track';
import { colors } from '@/theme';

const DOORS: DoorId[] = ['spicy', 'deeper', 'recap', 'milestone', 'rescue', 'deck', 'night', 'year'];

function Cards({ cards, free, open, lock, peek }: { cards: string[]; free: number; open: boolean; lock: React.ReactNode; peek?: boolean }) {
  const [i, setI] = useState(0);
  const locked = !open && i >= free;
  return (
    <View style={{ gap: 14 }}>
      {locked && peek && (
        // A locked level still shows what's inside, blurred: you see the heat before the price.
        <Card style={{ minHeight: 160, justifyContent: 'center', padding: 26 }}>
          <View style={{ filter: 'blur(7px)', userSelect: 'none' } as object} aria-hidden>
            <H size={24} style={{ textAlign: 'center' }}>{cards[i % cards.length]}</H>
          </View>
        </Card>
      )}
      {locked ? lock : (
        <Card style={{ minHeight: 240, justifyContent: 'center', padding: 26 }}>
          <Muted style={{ textAlign: 'center', marginBottom: 12 }}>{i + 1}/{cards.length}</Muted>
          <H size={26} style={{ textAlign: 'center' }}>{cards[i]}</H>
        </Card>
      )}
      {!locked && <Button label={i + 1 < cards.length ? 'Próxima' : 'Do começo'} onPress={() => setI((i + 1) % cards.length)} />}
    </View>
  );
}

/**
 * Spicy mode only opens when both said yes, and each yes is secret: nobody learns the other topou
 * until both did, so asking never risks a "no". The partner only gets a neutral hint.
 */
function Spicy({ s }: { s: State }) {
  const { setState } = useApp();
  const p = s.couple?.partnerName || 'seu amor';
  const me = !!s.me?.spicy;
  const both = !!s.couple?.partnerSpicy;
  const yes = async () => {
    const r = await setSpicy(true);
    setState(r);
    track('spicy_secret_yes');
    // Announce only when this yes completes the pair.
    if (r.couple?.partnerSpicy) nudge('spicy');
  };
  if (!me) {
    return (
      <Card style={{ gap: 12, alignItems: 'center', paddingVertical: 24 }}>
        <Icon name="flame" size={32} color={colors.accent} />
        <H size={26} style={{ textAlign: 'center' }}>Modo Picante</H>
        <Muted style={{ textAlign: 'center' }}>Perguntas pra reacender a intimidade: relembrar, flertar e se descobrir de novo. Nada explícito, só o começo; o resto é com vocês.</Muted>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', alignSelf: 'stretch', backgroundColor: colors.bg, borderRadius: 14, padding: 14 }}>
          <Icon name="lock" size={18} color={colors.accent} />
          <Muted style={{ flex: 1 }}>Seu sim fica em segredo. {p} só fica sabendo se topar também, e aí abre pros dois ao mesmo tempo.</Muted>
        </View>
        <Button label="Eu toparia" onPress={() => void yes()} style={{ alignSelf: 'stretch' }} />
        <Muted style={{ fontSize: 12 }}>Só para maiores de 18. Dá pra desfazer quando quiser.</Muted>
      </Card>
    );
  }
  if (!both) {
    const link = typeof window !== 'undefined' ? `${window.location.origin}/?door=spicy` : '';
    return (
      <Card style={{ gap: 12, alignItems: 'center', paddingVertical: 24 }}>
        <Icon name="lock" size={30} color={colors.accent} />
        <H size={24} style={{ textAlign: 'center' }}>Seu sim tá guardado</H>
        <Muted style={{ textAlign: 'center' }}>{p} não sabe que você topou. Se topar também, abre pros dois e vocês descobrem juntos.</Muted>
        <Button kind="wa" label={`Mandar uma indireta pra ${p}`} onPress={() => { track('spicy_hint'); openWhatsApp(`Tem uma coisa nova no Grudados que eu queria ver com você 👀 ${link}`, 'spicy_hint'); }} style={{ alignSelf: 'stretch' }} />
        <Pressable onPress={async () => { setState(await setSpicy(false)); track('spicy_secret_undo'); }} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Muted style={{ textDecorationLine: 'underline' }}>Desfazer meu sim</Muted>
        </Pressable>
      </Card>
    );
  }
  return <SpicyLevels s={s} />;
}

function SpicyLevels({ s }: { s: State }) {
  const d = doorRef('spicy', s);
  const [lv, setLv] = useState(0);
  const L = SPICY_LEVELS[lv];
  const open = isOpen(s, 'spicy', d.key);
  const free = spicyFree(L.id);
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {SPICY_LEVELS.map((l, i) => (
          <Chip key={l.id} label={l.title} active={i === lv} icon={!open && spicyFree(l.id) === 0 ? 'lock' : undefined}
            onPress={() => { track('spicy_level', { level: l.id }); setLv(i); }} />
        ))}
      </View>
      {!open && L.id === 'faisca' && <Muted>As 3 primeiras são por nossa conta.</Muted>}
      {!open && L.id === 'brasa' && isFridayNight() && <Muted>Sexta à noite: a primeira da Brasa é por nossa conta.</Muted>}
      <Cards key={L.id} cards={SPICY.slice(L.from, L.to)} free={free} open={open} peek={free === 0} lock={<Lock s={s} d={d} />} />
    </View>
  );
}

function YearRecap({ s, year }: { s: State; year: string }) {
  const [days, setDays] = useState<HistoryDay[] | null>(null);
  useEffect(() => { history().then(setDays).catch(() => setDays([])); }, []);
  if (!days) return <Muted>Montando a retrospectiva…</Muted>;
  const st = yearStats(days, year);
  const p = s.couple?.partnerName || 'Seu amor';
  return (
    <View style={{ gap: 14 }}>
      <Card style={{ gap: 14 }}>
        <View><H size={56}>{st.both}</H><Over>{st.both === 1 ? 'pergunta respondida juntos' : 'perguntas respondidas juntos'}</Over></View>
        <View><H size={40}>{st.best}</H><Over>{st.best === 1 ? 'dia de sequência, o recorde' : 'dias seguidos, o recorde'}</Over></View>
        {st.top && <T>Reação do ano: <T style={{ fontWeight: '700' }}>{st.top}</T></T>}
      </Card>
      {st.fav && (
        <Card style={{ gap: 8 }}>
          <Over>A resposta do ano</Over>
          <T style={{ fontWeight: '700' }}>{questionFor(st.fav.q, st.fav.day)}</T>
          <T><T style={{ fontWeight: '700' }}>Você: </T>{answerText(st.fav.q, st.fav.mine, st.fav.day)}</T>
          <T><T style={{ fontWeight: '700' }}>{p}: </T>{answerText(st.fav.q, st.fav.partner, st.fav.day)}</T>
        </Card>
      )}
      <Button icon="sparkles" label="Postar nos stories" onPress={() => void shareYearStory(s, st)} />
    </View>
  );
}

function Recap({ s, monthKey }: { s: State; monthKey: string }) {
  const [days, setDays] = useState<HistoryDay[] | null>(null);
  useEffect(() => { history().then(setDays).catch(() => setDays([])); }, []);
  if (!days) return <Muted>Montando a retrospectiva…</Muted>;
  // The month of answers leading up to this mesversário (key is its YYYY-MM), up to today.
  const startD = new Date(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)) - 2, 28);
  const start = `${startD.getFullYear()}-${String(startD.getMonth() + 1).padStart(2, '0')}-${String(startD.getDate()).padStart(2, '0')}`;
  const end = `${monthKey}-31`;
  const month = days.filter((d) => d.day >= start && d.day <= end);
  const both = month.filter((d) => d.partner);
  const reactions = month.flatMap((d) => [d.my_reaction, d.partner_reaction]).filter(Boolean) as string[];
  const top = Object.entries(reactions.reduce<Record<string, number>>((a, r) => ({ ...a, [r]: (a[r] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0]?.[0];
  const loved = both.filter((d) => ['❤️', '🥹'].includes(d.my_reaction ?? '') || ['❤️', '🥹'].includes(d.partner_reaction ?? '')).slice(0, 3);
  const p = s.couple?.partnerName || 'Seu amor';
  return (
    <View style={{ gap: 14 }}>
      <Card style={{ alignItems: 'center', gap: 6 }}>
        <T style={{ fontSize: 44, fontWeight: '800', color: colors.accent }}>{both.length}</T>
        <T style={{ fontWeight: '700' }}>{both.length === 1 ? 'pergunta respondida juntos' : 'perguntas respondidas juntos'}</T>
        {top && <Muted>Reação do mês: {top}</Muted>}
        {!!s.streak && <Muted>Sequência atual: {s.streak} dias</Muted>}
      </Card>
      {(loved.length ? loved : both.slice(0, 3)).map((d) => (
        <Card key={d.day} style={{ gap: 8 }}>
          <T style={{ fontWeight: '700' }}>{questionFor(d.q, d.day)}</T>
          <T><T style={{ fontWeight: '700' }}>Você: </T>{answerText(d.q, d.mine, d.day)}</T>
          <T><T style={{ fontWeight: '700' }}>{p}: </T>{answerText(d.q, d.partner, d.day)}</T>
        </Card>
      ))}
      {both.length === 0 && <Muted>Quando vocês responderem juntos, o mês de vocês aparece aqui.</Muted>}
    </View>
  );
}

export default function Porta() {
  const params = useLocalSearchParams<{ door?: string; key?: string }>();
  const { state, forceNight } = useApp();
  const id = (DOORS.includes(params.door as DoorId) ? params.door : 'deeper') as DoorId;
  // Modo Picante always opens in the night palette.
  useEffect(() => {
    if (id !== 'spicy') return;
    forceNight(true);
    return () => forceNight(false);
  }, [id, forceNight]);
  if (!state.couple) return null;
  const s = state;
  const d = doorRef(id, s, params.key || undefined);
  const open = isOpen(s, id, d.key);

  let body: React.ReactNode;
  if (id === 'spicy') body = <Spicy s={s} />;
  else if (!open) body = <Lock s={s} d={d} />;
  else if (id === 'deeper') {
    const q = s.today?.q ?? 0;
    body = (
      <View style={{ gap: 12 }}>
        <Muted>Sobre: {questionFor(q, s.today?.day)}</Muted>
        {[0, 1, 2].map((k) => (
          <Card key={k}><H size={22}>{DEEPER[(q * 3 + k) % DEEPER.length]}</H></Card>
        ))}
        <Muted style={{ textAlign: 'center' }}>Conversem com calma. Sem resposta certa.</Muted>
      </View>
    );
  } else if (id === 'recap') body = <Recap s={s} monthKey={d.key} />;
  else if (id === 'year') body = <YearRecap s={s} year={d.key} />;
  else if (id === 'night') {
    body = (
      <View style={{ gap: 10 }}>
        <Muted>Tudo liberado até o fim do dia.</Muted>
        <Row icon="flame" title="Modo Picante" onPress={() => router.replace({ pathname: '/porta', params: { door: 'spicy' } })} />
        <Row icon="wine" title="Modo encontro" detail="Todos os baralhos" onPress={() => router.replace('/encontro')} />
        <Row icon="waves" title="Ir mais fundo" detail="3 perguntas sobre a resposta de hoje" onPress={() => router.replace({ pathname: '/porta', params: { door: 'deeper' } })} last />
      </View>
    );
  }
  else if (id === 'milestone') {
    body = (
      <View style={{ gap: 12 }}>
        <Card style={{ alignItems: 'center' }}>
          <T style={{ fontSize: 44, fontWeight: '800', color: colors.accent }}>{(daysSince(s.couple!.startedOn) ?? Number(d.key)).toLocaleString('pt-BR')}</T>
          <Over>dias juntos</Over>
        </Card>
        {MILESTONE_QS.map((q) => <Card key={q}><H size={22}>{q}</H></Card>)}
      </View>
    );
  } else if (id === 'rescue') {
    body = (
      <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 26 }}>
        <Icon name="buoy" size={34} color={colors.accent} />
        <H size={26} style={{ textAlign: 'center' }}>Sequência salva: {s.streak} {s.streak === 1 ? 'dia' : 'dias'}</H>
        <Button label="Voltar pra pergunta de hoje" onPress={() => router.replace('/')} style={{ alignSelf: 'stretch' }} />
      </Card>
    );
  } else {
    body = (
      <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 26 }}>
        <H size={24} style={{ textAlign: 'center' }}>Modo encontro liberado hoje</H>
        <Button label="Abrir os baralhos" onPress={() => router.replace('/encontro')} style={{ alignSelf: 'stretch' }} />
      </Card>
    );
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 18, gap: 14, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      {open && id !== 'spicy' && <View style={{ gap: 6 }}><Icon name={d.icon} size={24} color={colors.accent} /><H size={28}>{d.title}</H></View>}
      {id === 'spicy' && s.me?.spicy && s.couple!.partnerSpicy && <View style={{ gap: 6 }}><Over>18+</Over><H size={28}>Modo Picante</H></View>}
      {body}
    </ScrollView>
  );
}

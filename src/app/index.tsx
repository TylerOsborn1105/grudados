import { Link, Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, H, Icon, Muted, Over, Ribbon, Row, T, TabBar, type IconName } from '@/components/ui';
import { guessFor, isGuessDay, parseGuess } from '@/content/doors';
import { DAILY } from '@/content/questions';
import { answer, comebackCheck, comebackClaim, history, isError, react, type HistoryDay, type State } from '@/lib/api';
import { door as doorRef, doorOfTheDay, giftSeason, isOpen, openDoor, recapYear, yearOnSale, type DoorRef } from '@/lib/doors';
import { daysSince, monthsLabel, nextMesversario } from '@/lib/dates';
import { DEMO, demo } from '@/lib/demo';
import { installMode, onInstallAvailable, promptInstall, type InstallMode } from '@/lib/pwa';
import { copyText, inviteLink, inviteText, openWhatsApp } from '@/lib/share';
import { useApp } from '@/lib/state';
import { takePendingDoor, track } from '@/lib/track';
import { shareWallpaper } from '@/lib/wallpaper';
import { enablePush, nudge, pushState, shouldAsk, snoozeAsk, type PushState } from '@/lib/webpush';
import { Avatars, FadeUp, Reveal, Sun } from '@/components/Couple';
import { colors } from '@/theme';

// Stored as emoji (unchanged data); shown as line icons.
const REACTIONS: { e: string; icon: IconName; label: string }[] = [
  { e: '❤️', icon: 'heart', label: 'Amei' },
  { e: '😂', icon: 'laugh', label: 'Ri' },
  { e: '🥹', icon: 'handheart', label: 'Me tocou' },
  { e: '😮', icon: 'zap', label: 'Uau' },
  { e: '🔥', icon: 'flame', label: 'Fogo' },
];
const reactionIcon = (e: string | null | undefined) => REACTIONS.find((r) => r.e === e)?.icon;

function Bubble({ who, text, mine, reaction }: { who: string; text: string; mine?: boolean; reaction?: string | null }) {
  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '88%', gap: 4 }}>
      <Muted style={{ textAlign: mine ? 'right' : 'left', fontSize: 13 }}>{who}</Muted>
      <View style={{ backgroundColor: mine ? colors.me : colors.them, borderRadius: 16, borderBottomRightRadius: mine ? 4 : 16, borderBottomLeftRadius: mine ? 16 : 4, paddingVertical: 11, paddingHorizontal: 15 }}>
        <T selectable>{text}</T>
      </View>
      {reactionIcon(reaction) ? (
        <View style={{ alignSelf: mine ? 'flex-start' : 'flex-end', marginTop: -12, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.hair, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={reactionIcon(reaction)!} size={15} color={colors.accent} fill={reaction === '❤️' ? colors.accent : undefined} />
        </View>
      ) : null}
    </View>
  );
}

/** Top of Hoje: both faces, names, days together. */
function Header({ s }: { s: State }) {
  const c = s.couple!;
  const days = daysSince(c.startedOn);
  const mes = nextMesversario(c.startedOn);
  const line = [
    days !== null ? `${days.toLocaleString('pt-BR')} ${days === 1 ? 'dia' : 'dias'} juntos` : null,
    mes ? (mes.inDays === 0 ? `mesversário de ${monthsLabel(mes.months)} hoje` : `mesversário em ${mes.inDays} ${mes.inDays === 1 ? 'dia' : 'dias'}`) : null,
  ].filter(Boolean).join(' · ');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <Avatars size={50} />
      <View style={{ flex: 1 }}>
        <T style={{ fontWeight: '700', fontSize: 16 }} numberOfLines={1}>{s.me?.name}{c.partnerName ? ` & ${c.partnerName}` : ''}</T>
        {!!line && <T style={{ fontSize: 13.5, lineHeight: 18, color: colors.text, opacity: 0.75 }} numberOfLines={1}>{line}</T>}
      </View>
      <Link href="/ajustes" asChild><Pressable accessibilityRole="button" accessibilityLabel="Ajustes" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="settings" size={22} color={colors.text} /></Pressable></Link>
    </View>
  );
}

/** The streak as a sunrise. */
function SunCard({ s }: { s: State }) {
  if (!s.couple?.paired) return null;
  const n = s.streak ?? 0;
  const left = Math.max(0, 30 - n);
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Sun streak={n} />
      <T style={{ fontWeight: '600' }}>{n === 0 ? 'O sol de vocês ainda não nasceu' : n === 1 ? '1 dia seguido' : `${n} dias seguidos`}</T>
      <Muted style={{ textAlign: 'center', fontSize: 13 }}>
        {n === 0 ? 'Ele sobe um pouco a cada dia que os dois respondem.' : left > 0 ? `Ele sobe a cada dia que os dois respondem. Faltam ${left} pro sol inteiro.` : 'Sol inteiro. Agora é manter aceso.'}
      </Muted>
    </View>
  );
}

function Invite({ s }: { s: State }) {
  const c = s.couple!;
  const p = c.partnerName || 'seu amor';
  const [copied, setCopied] = useState(false);
  const share = () => {
    track('invite_share', { where: 'home' });
    openWhatsApp(inviteText(c.partnerName, c.code), 'invite');
    if (DEMO) void demo('demo_partner_join', {});
  };
  const copy = async () => {
    track('invite_copy');
    setCopied(await copyText(inviteText(c.partnerName, c.code)));
  };
  return (
    <Card style={{ gap: 10 }}>
      <Over>Convite</Over>
      <T style={{ fontWeight: '600', fontSize: 17 }}>Falta {p} entrar</T>
      <Muted>Mande o convite. Quando {p} entrar, vocês respondem juntos todo dia.</Muted>
      <Button kind="wa" label={`Chamar ${p} no WhatsApp`} onPress={share} />
      <Pressable onPress={copy} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
        <Muted style={{ textAlign: 'center' }}>{copied ? 'Link copiado. É só colar pra ' + p + '.' : 'Copiar o link'}</Muted>
      </Pressable>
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
        // The subscription wall, once, right after the starter's first answer: they've put something in,
        // and Premium is now about the answer they're waiting for.
        if (c.iStarted && !c.giftsGiven && !c.premium) router.push({ pathname: '/paywall', params: { from: 'onboarding' } });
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
    <Card style={[{ gap: 16, padding: 22 }, { boxShadow: `0 24px 60px -18px ${colors.pink}66, 0 12px 40px -24px ${colors.sun}99` } as object]}>
      <Over>{g ? `Dia de adivinhar · você conhece ${p}?` : 'Pergunta de hoje'}</Over>
      <H size={27}>{q}</H>

      {!t.mine && (
        <>
          {c.paired && (
            <T style={{ color: t.partnerAnswered ? colors.accent : colors.muted, fontWeight: t.partnerAnswered ? '700' : '400' }}>
              {t.partnerAnswered ? `${p} já respondeu. Responda pra ver.` : `${p} ainda não respondeu.`}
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
          <View style={{ borderRadius: 16, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, padding: 18, alignItems: 'center', gap: 6 }}>
            <Icon name="lock" size={22} color={colors.muted} />
            <T style={{ fontWeight: '600' }}>{c.paired ? `Esperando ${p} responder` : `${p} ainda não entrou`}</T>
            <Muted style={{ textAlign: 'center' }}>As duas respostas aparecem quando vocês dois responderem.</Muted>
          </View>
          {c.paired && <Button kind="wa" label={`Cutucar ${p} no WhatsApp`} onPress={poke} />}
          <HeadsUp p={p} />
        </>
      )}

      {t.mine && t.partner && (
        <>
          <Reveal day={t.day}>
            {g ? <GuessReveal s={s} /> : (
              <View style={{ gap: 12 }}>
                <Bubble who="Você" text={t.mine} mine reaction={t.partnerReaction} />
                <Bubble who={p} text={t.partner} reaction={t.myReaction} />
              </View>
            )}
          </Reveal>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
            {REACTIONS.map(({ e, icon, label }) => {
              const on = t.myReaction === e;
              return (
                <Pressable key={e} accessibilityRole="button" accessibilityLabel={label} onPress={async () => { track('react', { e }); setState(await react(e)); }}
                  style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: on ? colors.accent : colors.hair, backgroundColor: on ? colors.accentSoft : 'transparent' }}>
                  <Icon name={icon} size={20} color={on ? colors.accent : colors.muted} fill={on && icon === 'heart' ? colors.accent : undefined} />
                </Pressable>
              );
            })}
          </View>
          <DoorTeaser d={doorOfTheDay(s)} s={s} />
          <Muted style={{ textAlign: 'center' }}>Amanhã tem pergunta nova.</Muted>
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
          style={{ paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: value === i ? colors.cta : colors.hair, backgroundColor: value === i ? colors.cta : 'transparent' }}>
          <T style={{ color: value === i ? colors.ctaInk : colors.text, fontSize: 15, fontWeight: value === i ? '600' : '400' }}>{o}</T>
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
        <Muted>{p} chutou: {g.options[them.guess]} · {theyGot ? 'acertou' : 'errou'}</Muted>
      </Card>
      <Card style={{ backgroundColor: colors.them, borderColor: colors.them, gap: 4 }}>
        <T><T style={{ fontWeight: '700' }}>{p}: </T>{g.options[them.me]}</T>
        <Muted>Você chutou: {g.options[me.guess]} · {iGot ? 'acertou' : 'errou'}</Muted>
      </Card>
      <H size={22} style={{ textAlign: 'center' }}>{hits === 2 ? 'Acertaram os dois. Grudados mesmo.' : hits === 1 ? '1 de 2. Quase lá.' : 'Ninguém acertou. Expliquem-se.'}</H>
    </View>
  );
}

/** The door after the reveal: one tap to the paid next step (or to it, if already open). */
function DoorTeaser({ d, s }: { d: DoorRef; s: State }) {
  const open = d.door !== 'spicy' && isOpen(s, d.door, d.key);
  useEffect(() => { track('door_teaser', { door: d.door }); }, [d.door]);
  return (
    <Pressable accessibilityRole="button" onPress={() => { track('door_tap', { door: d.door, via: 'teaser' }); openDoor(d); }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderTopWidth: 1, borderColor: colors.hair, paddingTop: 16 }}>
        <Icon name={d.icon} size={22} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '600' }}>{d.title}</T>
          <Muted>{d.teaser}</Muted>
        </View>
        <Icon name={open ? 'chevron' : 'lock'} size={18} color={colors.muted} />
      </View>
    </Pressable>
  );
}

function Rescue({ s }: { s: State }) {
  if (!s.rescue || isOpen(s, 'rescue', s.rescue.day)) return null;
  const d = doorRef('rescue', s);
  return (
    <Pressable accessibilityRole="button" onPress={() => { track('door_tap', { door: 'rescue', via: 'banner' }); openDoor(d); }}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, borderColor: colors.accent }}>
        <Icon name="buoy" size={22} color={colors.accent} />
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
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Icon name="gift" size={16} color={colors.accent} />
      <T style={{ fontWeight: '600', color: colors.accent, fontSize: 14 }}>{n} {n === 1 ? 'presente' : 'presentes'} pra usar até {until}</T>
    </View>
  );
}

function GiftBanner({ s }: { s: State }) {
  const season = giftSeason();
  if (!season || s.couple?.premium) return null;
  const p = s.couple?.partnerName || 'seu amor';
  return (
    <Pressable accessibilityRole="button" onPress={() => { track('door_tap', { door: 'gift', via: 'banner' }); router.push({ pathname: '/paywall', params: { from: 'gift' } }); }}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Icon name="gift" size={22} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '600' }}>Presente de {season} pra {p}</T>
          <Muted>1 ano de Grudados com tudo liberado, no Pix.</Muted>
        </View>
        <Icon name="chevron" size={18} color={colors.muted} />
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
      <Over>A semana de vocês</Over>
      <T>{both} de 7 dias respondidos juntos</T>
      {tries > 0 && <T>{hits} de {tries} chutes certos</T>}
      {!!s.streak && <T>Sequência de {s.streak}</T>}
      <Muted>A retrospectiva completa sai no mesversário.</Muted>
    </Card>
  );
}

/** Android first: once they've answered, offer the home-screen app (one tap where Chrome allows it). */
function Install({ p }: { p: string }) {
  const [mode, setMode] = useState<InstallMode>(() => installMode());
  const [hidden, setHidden] = useState(() => typeof localStorage !== 'undefined' && localStorage.getItem('gr_install_no') === '1');
  useEffect(() => onInstallAvailable(() => setMode(installMode())), []);
  if (hidden || !mode || mode === 'ios') return null;
  const no = () => { try { localStorage.setItem('gr_install_no', '1'); } catch { /* ignore */ } setHidden(true); };
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Icon name="phone" size={22} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '600' }}>Grudados na tela inicial</T>
          <Muted>Abre como app e avisa quando {p} responder.</Muted>
        </View>
      </View>
      {mode === 'prompt' && <Button label="Instalar" onPress={async () => { track('install_tap'); if (await promptInstall()) { track('install_ok'); setHidden(true); } }} />}
      {mode === 'android' && <Muted>No Chrome, toque em ⋮ (canto de cima) e depois em “Instalar app” ou “Adicionar à tela inicial”.</Muted>}
      {mode === 'inapp' && <Muted>Você abriu pelo Instagram ou TikTok. Toque em ⋯ e escolha “Abrir no navegador” pra instalar.</Muted>}
      <Pressable onPress={no} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}><Muted style={{ textAlign: 'center' }}>Agora não</Muted></Pressable>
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
      <Button kind="soft" icon="bell" label="Me avisa" onPress={async () => setSt(await enablePush('waiting'))} />
      <Pressable onPress={() => { void snoozeAsk(); setAsk(false); }}><Muted style={{ textAlign: 'center' }}>Agora não</Muted></Pressable>
    </View>
  );
}

/** Win-back: a couple quiet for 3+ days gets tonight's Modo Picante on the house (once every 30 days). */
function Comeback({ s }: { s: State }) {
  const { setState } = useApp();
  const [offer, setOffer] = useState(false);
  const [busy, setBusy] = useState(false);
  const paired = !!s.couple?.paired;
  useEffect(() => {
    if (!paired) return;
    comebackCheck().then((r) => { setOffer(!!r?.offer); if (r?.offer) track('comeback_offer'); }).catch(() => {});
  }, [paired]);
  if (!offer) return null;
  const p = s.couple?.partnerName || 'seu amor';
  return (
    <Card style={{ gap: 10, borderColor: colors.accent }}>
      <Over style={{ color: colors.accent }}>Presente de volta</Over>
      <T style={{ fontWeight: '700', fontSize: 18 }}>Que saudade de vocês dois.</T>
      <Muted>Hoje à noite o Modo Picante é por nossa conta, pra você e {p}.</Muted>
      <Button label="Abrir o presente" icon="gift" busy={busy} onPress={async () => {
        setBusy(true);
        try {
          const r = await comebackClaim();
          setState(r);
          setOffer(false);
          openDoor(doorRef('spicy', r));
        } finally {
          setBusy(false);
        }
      }} />
    </Card>
  );
}

export default function Home() {
  const { state, joinCode, switchCode } = useApp();
  useEffect(() => {
    // Arrived from a "pedir pro amor" link: go straight to that door.
    const d = takePendingDoor();
    if (d && state.couple?.paired) router.push({ pathname: '/porta', params: { door: d.door, ...(d.key ? { key: d.key } : {}) } });
  }, [state.couple?.paired]);
  if (switchCode) return <Redirect href="/voltar" />;
  if (!state.couple) return <Redirect href={joinCode ? '/entrar' : '/comecar'} />;
  // Your own invite link, opened on your own phone, just brings you home.
  if (joinCode && joinCode !== state.couple.code && !state.couple.paired) return <Redirect href="/entrar" />;
  const s = state;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      {DEMO && <View style={{ backgroundColor: colors.plum, padding: 6, zIndex: 2 }}><T style={{ textAlign: 'center', color: '#FFF3EA', fontSize: 12.5 }}>Demonstração: sem servidor, com um par de mentirinha.</T></View>}
      <View style={{ flex: 1 }}>
      <Ribbon height={260} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 14, paddingBottom: 32, gap: 22, maxWidth: 520, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <FadeUp><Header s={s} /></FadeUp>
        <View style={{ height: 18 }} />
        <Comeback s={s} />
        <FadeUp delay={120}><Today s={s} /></FadeUp>
        {!s.couple!.paired && <Invite s={s} />}
        {!!s.today?.mine && <Install p={s.couple!.partnerName || 'seu amor'} />}
        <Gifts s={s} />
        <Rescue s={s} />
        <SunCard s={s} />
        <Week s={s} />
        <GiftBanner s={s} />
        <View style={{ gap: 4 }}>
          <Over>Pra vocês</Over>
          <Row icon="flame" title="Modo Picante" tag="18+"
            detail={s.me?.spicy && s.couple!.partnerSpicy ? 'Os dois toparam. Hoje tem?' : s.me?.spicy ? `Esperando ${s.couple!.partnerName || 'seu amor'} topar` : 'Só abre se os dois toparem.'}
            onPress={() => openDoor(doorRef('spicy', s))} />
          {yearOnSale() && <Row icon="party" title={`Retrospectiva ${recapYear()}`} tag="NOVO" detail="O ano de vocês em respostas, pronto pra postar." onPress={() => { track('door_tap', { door: 'year', via: 'row' }); openDoor(doorRef('year', s)); }} />}
          <Row icon="phone" title="Papel de parede de hoje" detail="Os dias juntos de vocês na tela de bloqueio." onPress={() => void shareWallpaper(s)} last />
        </View>
      </ScrollView>
      </View>
      <TabBar />
    </SafeAreaView>
  );
}

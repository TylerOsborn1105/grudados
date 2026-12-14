import { Link, Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, H, Muted, T } from '@/components/ui';
import { DAILY } from '@/content/questions';
import { answer, isError, react, type State } from '@/lib/api';
import { daysSince, monthsLabel, nextMesversario } from '@/lib/dates';
import { DEMO, demo } from '@/lib/demo';
import { inviteLink, openWhatsApp } from '@/lib/share';
import { useApp } from '@/lib/state';
import { track } from '@/lib/track';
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
  const q = DAILY[t.q % DAILY.length];

  const send = async () => {
    setBusy(true);
    try {
      const r = await answer(text);
      if (!isError(r)) {
        setState(r);
        setText('');
      }
    } finally {
      setBusy(false);
    }
  };

  const poke = () => {
    track('poke');
    const link = c.paired ? (typeof window !== 'undefined' ? window.location.origin : '') : inviteLink(c.code);
    openWhatsApp(`Respondi a pergunta de hoje no Grudados 👀 Responde pra ver a minha: ${link}`, 'poke');
  };

  return (
    <Card style={{ gap: 14 }}>
      <Muted style={{ textTransform: 'uppercase', letterSpacing: 1, fontSize: 12, fontWeight: '700' }}>Pergunta de hoje</Muted>
      <H size={24}>{q}</H>

      {!t.mine && (
        <>
          {c.paired && (
            <T style={{ color: t.partnerAnswered ? colors.accent : colors.muted, fontWeight: t.partnerAnswered ? '700' : '400' }}>
              {t.partnerAnswered ? `🔒 ${p} já respondeu. Responda pra ver.` : `${p} ainda não respondeu.`}
            </T>
          )}
          <TextInput
            value={text} onChangeText={setText} multiline maxLength={1000} placeholder="Sua resposta…"
            style={{ minHeight: 90, backgroundColor: colors.bg, borderRadius: 14, padding: 14, fontSize: 17, color: colors.text, textAlignVertical: 'top' }}
          />
          <Button label="Responder" disabled={!text.trim()} busy={busy} onPress={send} />
        </>
      )}

      {t.mine && !t.partner && (
        <>
          <Bubble who="Você" text={t.mine} mine />
          <View style={{ backgroundColor: colors.surfaceHigh, borderRadius: 16, padding: 16, alignItems: 'center', gap: 4 }}>
            <T style={{ fontSize: 26 }}>🔒</T>
            <T style={{ fontWeight: '700' }}>{c.paired ? `Esperando ${p} responder` : `${p} ainda não entrou`}</T>
            <Muted style={{ textAlign: 'center' }}>As duas respostas aparecem quando vocês dois responderem.</Muted>
          </View>
          {c.paired && <Button kind="wa" label={`Cutucar ${p} no WhatsApp`} onPress={poke} />}
        </>
      )}

      {t.mine && t.partner && (
        <>
          <Bubble who="Você" text={t.mine} mine reaction={t.partnerReaction} />
          <Bubble who={p} text={t.partner} reaction={t.myReaction} />
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
            {REACTIONS.map((e) => (
              <Pressable key={e} accessibilityRole="button" onPress={async () => { track('react', { e }); setState(await react(e)); }}
                style={{ padding: 8, borderRadius: 999, backgroundColor: t.myReaction === e ? colors.accentSoft : 'transparent' }}>
                <T style={{ fontSize: 24 }}>{e}</T>
              </Pressable>
            ))}
          </View>
          <Muted style={{ textAlign: 'center' }}>Amanhã tem pergunta nova 💛</Muted>
        </>
      )}
    </Card>
  );
}

export default function Home() {
  const { state, joinCode } = useApp();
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
        {!s.couple!.paired && <Invite s={s} />}
        <Today s={s} />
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

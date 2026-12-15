import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Button, Card, Muted, Over, T } from '@/components/ui';
import { deleteMe, isError, setStarted, switchMake, unpair } from '@/lib/api';
import { parseBR } from '@/lib/dates';
import { copyText, inviteText, openWhatsApp } from '@/lib/share';
import { track } from '@/lib/track';
import { useApp } from '@/lib/state';
import { colors } from '@/theme';

const toBR = (iso: string | null | undefined) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '');
const mask = (t: string) => { const d = t.replace(/\D/g, '').slice(0, 8); return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/'); };

/** "Desde quando": fix a typo after onboarding. */
function StartDate() {
  const { state, setState } = useApp();
  const [v, setV] = useState(toBR(state.couple?.startedOn));
  const [saved, setSaved] = useState(false);
  const iso = parseBR(v);
  const changed = (iso ?? '') !== (state.couple?.startedOn ?? '');
  return (
    <Card style={{ gap: 10 }}>
      <Over>Desde quando vocês estão juntos</Over>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <TextInput value={v} onChangeText={(t) => { setV(mask(t)); setSaved(false); }} placeholder="DD/MM/AAAA" keyboardType="number-pad"
          style={{ flex: 1, borderWidth: 1, borderColor: colors.hair, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 17, color: colors.text }} />
        <Button label={saved ? 'Salvo' : 'Salvar'} disabled={!changed || (v.length > 0 && !iso)} onPress={async () => {
          const r = await setStarted(iso);
          if (!isError(r)) { setState(r); setSaved(true); }
        }} />
      </View>
      {v.length === 10 && !iso && <Muted style={{ color: colors.danger }}>Essa data não existe (ou ainda não chegou).</Muted>}
    </Card>
  );
}

const origin = () => (typeof window !== 'undefined' ? window.location.origin : 'https://grudados.vercel.app');

/** "Trocar de celular": a one-time link (24h) for my own new phone, or for my partner's if theirs is lost. */
function SwitchPhone() {
  const { state } = useApp();
  const p = state.couple?.partnerName || 'seu amor';
  const [mine, setMine] = useState<string | null>(null);
  const [theirs, setTheirs] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const make = async (who: 'me' | 'partner') => {
    setErr(null);
    const r = await switchMake(who);
    if (isError(r)) { setErr('Não deu certo. Tenta de novo?'); return null; }
    track('switch_code', { who });
    return r.code;
  };
  return (
    <Card style={{ gap: 10 }}>
      <Over>Trocar de celular</Over>
      {mine ? (
        <>
          <Muted>No celular novo, abra o link ou digite o código em “Trocou de celular?”. Vale por 24 horas, uma vez.</Muted>
          <T style={{ fontSize: 28, letterSpacing: 4, fontWeight: '700', textAlign: 'center' }}>{mine}</T>
          <Button kind="soft" label={copied ? 'Link copiado' : 'Copiar o link'} onPress={async () => setCopied(await copyText(`${origin()}/?t=${mine}`))} />
          <Button kind="ghost" label="Mandar pra mim no WhatsApp" onPress={() => openWhatsApp(`Meu link pra voltar pro Grudados no celular novo: ${origin()}/?t=${mine}`, 'switch_self')} />
        </>
      ) : (
        <Button kind="soft" label="Vou usar outro celular" onPress={async () => setMine(await make('me'))} />
      )}
      {state.couple?.paired && (theirs ? (
        // Two taps on purpose: WhatsApp opens straight from a tap (after a network wait it can be blocked).
        <Button kind="wa" label={`Mandar o link pra ${p} no WhatsApp`} onPress={() => openWhatsApp(`${p}, pra voltar pro Grudados no celular novo, abre esse link: ${origin()}/?t=${theirs}`, 'switch_partner')} />
      ) : (
        <Button kind="ghost" label={`${p} trocou de celular`} onPress={async () => setTheirs(await make('partner'))} />
      ))}
      {err && <Muted style={{ color: colors.danger }}>{err}</Muted>}
    </Card>
  );
}

function confirm(msg: string) {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.confirm(msg);
  return true;
}

export default function Ajustes() {
  const { state, setState, refresh } = useApp();
  const [busy, setBusy] = useState(false);
  const c = state.couple;
  const p = c?.partnerName || 'seu amor';

  return (
    <ScrollView contentContainerStyle={{ padding: 18, gap: 14, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      {c && (
        <Card style={{ gap: 6 }}>
          <T style={{ fontWeight: '700' }}>{state.me?.name} & {p}</T>
          <Muted>{c.paired ? 'Vocês estão grudados.' : `Esperando ${p} entrar.`}</Muted>
          {c.premium ? <Muted>Premium: liberado no teste fechado</Muted> : (
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/paywall', params: { from: 'ajustes' } })} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Muted>Plano grátis · <T style={{ color: colors.accent, fontWeight: '700' }}>Ver o Premium</T></Muted>
            </Pressable>
          )}
          {!c.paired && (
            <Button kind="wa" label="Reenviar convite" onPress={() => openWhatsApp(inviteText(c.partnerName, c.code), 'invite_again')} style={{ marginTop: 8 }} />
          )}
        </Card>
      )}
      {c && <StartDate />}
      {c && <SwitchPhone />}
      <Card style={{ gap: 6 }}>
        <T style={{ fontWeight: '700' }}>Sobre o teste</T>
        <Muted>
          O Grudados está em teste fechado. Suas respostas só aparecem pro seu par. Não pedimos e-mail nem telefone, e nada é cobrado.
          Se você sentir medo do seu parceiro ou parceira, ligue 180 (Central de Atendimento à Mulher). Se precisar conversar, o CVV atende no 188.
        </Muted>
      </Card>
      {c && (
        <Pressable disabled={busy} onPress={async () => {
          if (!confirm(`Desfazer o casal com ${p}? A pergunta do dia deixa de ser compartilhada.`)) return;
          setBusy(true);
          setState(await unpair());
          await refresh();
          router.replace('/');
        }}>
          <T style={{ color: colors.danger, textAlign: 'center', padding: 10 }}>Desfazer o casal</T>
        </Pressable>
      )}
      <Pressable disabled={busy} onPress={async () => {
        if (!confirm('Apagar todas as suas respostas e sair? Isso não tem volta.')) return;
        setBusy(true);
        await deleteMe();
        setState({ couple: null });
        router.replace('/');
      }}>
        <T style={{ color: colors.danger, textAlign: 'center', padding: 10 }}>Apagar meus dados</T>
      </Pressable>
    </ScrollView>
  );
}

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, H, Icon, Mark, Muted, Over, T } from '@/components/ui';
import { createCouple, type CoupleStatus, type State } from '@/lib/api';
import { OpenInBrowser } from '@/components/OpenInBrowser';
import { inviteText, openWhatsApp } from '@/lib/share';
import { daysSince, monthsLabel, nextMesversario, parseBR, yearsSince } from '@/lib/dates';
import { useApp } from '@/lib/state';
import { creatorRef, track } from '@/lib/track';
import { colors } from '@/theme';

const STATUS: { id: CoupleStatus; label: string }[] = [
  { id: 'namorando', label: 'Namorando' },
  { id: 'noivos', label: 'Noivos' },
  { id: 'casados', label: 'Casados' },
  { id: 'distancia', label: 'À distância' },
];

const input = {
  backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 16,
  paddingVertical: 14, fontSize: 18, color: colors.text,
} as const;

/** "12032024" or "12/3/2024" -> "12/03/2024" as they type. */
function maskDate(s: string) {
  const d = s.replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/');
}

export default function Comecar() {
  const { profile, updateProfile, setState } = useApp();
  const [step, setStep] = useState(profile.ageOk ? 1 : 0);
  const [made, setMade] = useState<State | null>(null);
  const [name, setName] = useState('');
  const [partner, setPartner] = useState('');
  const [date, setDate] = useState('');
  const [status, setStatus] = useState<CoupleStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const iso = parseBR(date);
  // A typo (or a birthday) shows up as "14.727 dias juntos": over 25 years asks for a second look.
  const [sure, setSure] = useState(false);
  const years = yearsSince(iso);
  const odd = years !== null && years > 25 && !sure;

  const next = () => {
    track('onboarding_step', { step });
    setStep(step + 1);
  };

  // The couple is made when the status is picked, so the invite link exists the moment the last
  // screen shows and WhatsApp opens straight from the tap (a popup after a network wait gets blocked).
  const pick = async (st: CoupleStatus) => {
    setStatus(st);
    if (busy) return;
    setBusy(true);
    try {
      const s = await createCouple({ name: name.trim(), partner: partner.trim(), startedOn: iso, status: st, ref: creatorRef() });
      setMade(s);
      next();
    } catch {
      /* stays on this step; tapping again retries */
    } finally {
      setBusy(false);
    }
  };

  // No wall yet: they answer the first question first, and the wall comes right after (index.tsx).
  const finish = (invite: boolean) => {
    if (!made?.couple) return;
    if (invite) {
      track('invite_share', { where: 'onboarding' });
      openWhatsApp(inviteText(partner.trim(), made.couple.code), 'invite');
    }
    setState(made);
    router.replace('/');
  };

  const days = daysSince(iso);
  const mes = nextMesversario(iso);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 18, maxWidth: 480, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        {step > 0 && step < 4 && (
          <Pressable onPress={() => setStep(step - 1)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="chevron" size={18} color={colors.muted} /></View>
            <Muted>Voltar</Muted>
          </Pressable>
        )}

        {step === 0 && (
          <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
            <Mark size={52} />
            <H size={38}>Uma pergunta por dia.{'\n'}Dois minutos.{'\n'}Vocês dois.</H>
            <T style={{ fontSize: 18, color: colors.muted }}>
              Cada um responde no seu celular. A resposta do seu amor só aparece quando você responde a sua.
            </T>
            <OpenInBrowser />
            <Button label="Começar" onPress={async () => {
              await updateProfile({ ageOk: true, ageConfirmedAt: new Date().toISOString() });
              next();
            }} />
            <Muted style={{ fontSize: 13, textAlign: 'center' }}>Ao começar, você confirma que tem 18 anos ou mais e topa o teste fechado do Grudados.</Muted>
            <Pressable onPress={() => router.push('/voltar')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
              <Muted style={{ textAlign: 'center', textDecorationLine: 'underline' }}>Trocou de celular? Voltar pro seu casal</Muted>
            </Pressable>
          </View>
        )}

        {step === 1 && (
          <View style={{ gap: 14 }}>
            <H>Quem são vocês?</H>
            <Over>Você</Over>
            <TextInput autoFocus value={name} onChangeText={setName} placeholder="Seu nome ou apelido" maxLength={24} style={input} returnKeyType="next" />
            <Over style={{ marginTop: 6 }}>Seu amor</Over>
            <TextInput value={partner} onChangeText={setPartner} placeholder="Nome ou apelido do seu amor" maxLength={24} style={input}
              onSubmitEditing={() => name.trim() && partner.trim() && next()} />
            <Button label="Continuar" disabled={!name.trim() || !partner.trim()} onPress={next} />
          </View>
        )}

        {step === 2 && (
          <View style={{ gap: 14 }}>
            <H>Desde quando vocês estão juntos?</H>
            <TextInput autoFocus value={date} onChangeText={(t) => { setDate(maskDate(t)); setSure(false); }} placeholder="DD/MM/AAAA" keyboardType="number-pad" style={input} />
            {date.length === 10 && !iso && <T style={{ color: colors.danger }}>Essa data não existe (ou ainda não chegou).</T>}
            {odd ? (
              <View style={{ gap: 10 }}>
                <T>Isso dá <T style={{ fontWeight: '700' }}>{years} anos</T> juntos. É a data em que vocês começaram (não a de nascimento)?</T>
                <Button label={`Sim, ${years} anos juntos`} kind="ghost" onPress={() => { setSure(true); next(); }} />
              </View>
            ) : (
              <Button label="Continuar" disabled={!iso} onPress={next} />
            )}
            <Pressable onPress={() => { setDate(''); next(); }}><Muted style={{ textAlign: 'center' }}>Prefiro não dizer</Muted></Pressable>
          </View>
        )}

        {step === 3 && (
          <View style={{ gap: 14 }}>
            <H>Vocês estão…</H>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {STATUS.map((s) => <Chip key={s.id} label={s.label} active={status === s.id} onPress={() => pick(s.id)} />)}
            </View>
            {busy && <Muted>Preparando o convite…</Muted>}
          </View>
        )}

        {step === 4 && (
          <View style={{ flex: 1, justifyContent: 'center', gap: 16, alignItems: 'center' }}>
            {days !== null ? (
              <>
                <Muted>{name.trim()} & {partner.trim()}</Muted>
                <H size={80} style={{ letterSpacing: -2 }}>{days.toLocaleString('pt-BR')}</H>
                <Over style={{ color: colors.text }}>dias juntos</Over>
                {mes && (
                  <T style={{ textAlign: 'center', color: colors.muted, fontSize: 17 }}>
                    {mes.inDays === 0 ? `Hoje é mesversário de ${monthsLabel(mes.months)}.` : `O mesversário de ${monthsLabel(mes.months)} é daqui a ${mes.inDays} ${mes.inDays === 1 ? 'dia' : 'dias'}.`}
                  </T>
                )}
              </>
            ) : (
              <H size={30} style={{ textAlign: 'center' }}>{name.trim()} & {partner.trim()}</H>
            )}
            <T style={{ textAlign: 'center', fontSize: 17, marginTop: 8 }}>
              Uma pergunta por dia pra vocês dois. Chame {partner.trim()}: cada um responde no seu celular.
            </T>
            <Button kind="wa" label={`Chamar ${partner.trim()} no WhatsApp`} onPress={() => finish(true)} style={{ alignSelf: 'stretch', marginTop: 8 }} />
            <Pressable onPress={() => finish(false)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
              <Muted style={{ textAlign: 'center' }}>Ver a primeira pergunta antes</Muted>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

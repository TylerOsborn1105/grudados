import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, H, Mark, Muted, T } from '@/components/ui';
import { createCouple, type CoupleStatus } from '@/lib/api';
import { daysSince, monthsLabel, nextMesversario, parseBR } from '@/lib/dates';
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
  const [age, setAge] = useState(profile.ageOk);
  const [name, setName] = useState('');
  const [partner, setPartner] = useState('');
  const [date, setDate] = useState('');
  const [status, setStatus] = useState<CoupleStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const iso = parseBR(date);

  const next = () => {
    track('onboarding_step', { step });
    setStep(step + 1);
  };

  const finish = async () => {
    setBusy(true);
    try {
      const s = await createCouple({ name: name.trim(), partner: partner.trim(), startedOn: iso, status, ref: creatorRef() });
      setState(s);
      router.replace('/');
      router.push({ pathname: '/paywall', params: { from: 'onboarding' } });
    } finally {
      setBusy(false);
    }
  };

  const days = daysSince(iso);
  const mes = nextMesversario(iso);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 18, maxWidth: 480, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        {step > 0 && step < 5 && (
          <Pressable onPress={() => setStep(step - 1)} accessibilityRole="button"><Muted>← Voltar</Muted></Pressable>
        )}

        {step === 0 && (
          <View style={{ flex: 1, justifyContent: 'center', gap: 18 }}>
            <Mark size={52} />
            <H size={38}>Uma pergunta por dia.{'\n'}Dois minutos.{'\n'}Vocês dois.</H>
            <T style={{ fontSize: 18, color: colors.muted }}>
              Cada um responde no seu celular. A resposta do seu amor só aparece quando você responde a sua.
            </T>
            <Pressable onPress={() => setAge(!age)} accessibilityRole="checkbox" style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.accent, backgroundColor: age ? colors.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {age && <T style={{ color: '#fff', fontWeight: '900', lineHeight: 20 }}>✓</T>}
              </View>
              <Muted style={{ flex: 1 }}>Tenho 18 anos ou mais e aceito participar do teste fechado do Grudados.</Muted>
            </Pressable>
            <Button label="Começar" disabled={!age} onPress={async () => {
              await updateProfile({ ageOk: true, ageConfirmedAt: new Date().toISOString() });
              next();
            }} />
          </View>
        )}

        {step === 1 && (
          <View style={{ gap: 14 }}>
            <H>Como você se chama?</H>
            <TextInput autoFocus value={name} onChangeText={setName} placeholder="Seu nome ou apelido" maxLength={24} style={input} onSubmitEditing={() => name.trim() && next()} />
            <Button label="Continuar" disabled={!name.trim()} onPress={next} />
          </View>
        )}

        {step === 2 && (
          <View style={{ gap: 14 }}>
            <H>E o seu amor?</H>
            <TextInput autoFocus value={partner} onChangeText={setPartner} placeholder="Nome ou apelido" maxLength={24} style={input} onSubmitEditing={() => partner.trim() && next()} />
            <Button label="Continuar" disabled={!partner.trim()} onPress={next} />
          </View>
        )}

        {step === 3 && (
          <View style={{ gap: 14 }}>
            <H>Desde quando vocês estão juntos?</H>
            <TextInput autoFocus value={date} onChangeText={(t) => setDate(maskDate(t))} placeholder="DD/MM/AAAA" keyboardType="number-pad" style={input} />
            {date.length === 10 && !iso && <T style={{ color: colors.danger }}>Essa data não existe (ou ainda não chegou).</T>}
            <Button label="Continuar" disabled={!iso} onPress={next} />
            <Pressable onPress={() => { setDate(''); next(); }}><Muted style={{ textAlign: 'center' }}>Prefiro não dizer</Muted></Pressable>
          </View>
        )}

        {step === 4 && (
          <View style={{ gap: 14 }}>
            <H>Vocês estão…</H>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {STATUS.map((s) => <Chip key={s.id} label={s.label} active={status === s.id} onPress={() => setStatus(s.id)} />)}
            </View>
            <Button label="Continuar" disabled={!status} onPress={next} />
          </View>
        )}

        {step === 5 && (
          <View style={{ flex: 1, justifyContent: 'center', gap: 16, alignItems: 'center' }}>
            {days !== null ? (
              <>
                <Muted>{name.trim()} & {partner.trim()}</Muted>
                <T style={{ fontSize: 64, lineHeight: 70, fontWeight: '800', color: colors.accent }}>{days.toLocaleString('pt-BR')}</T>
                <H size={26} style={{ textAlign: 'center' }}>dias juntos</H>
                {mes && (
                  <T style={{ textAlign: 'center', color: colors.muted, fontSize: 17 }}>
                    {mes.inDays === 0 ? `Hoje é mesversário de ${monthsLabel(mes.months)}! 🎉` : `O mesversário de ${monthsLabel(mes.months)} é daqui a ${mes.inDays} ${mes.inDays === 1 ? 'dia' : 'dias'}.`}
                  </T>
                )}
              </>
            ) : (
              <H size={30} style={{ textAlign: 'center' }}>{name.trim()} & {partner.trim()}</H>
            )}
            <T style={{ textAlign: 'center', fontSize: 17, marginTop: 8 }}>
              A partir de hoje, uma pergunta por dia pra vocês dois. Dois minutos, e vocês vão se conhecer de um jeito novo.
            </T>
            <Button label="Ver a primeira pergunta" busy={busy} onPress={finish} style={{ alignSelf: 'stretch', marginTop: 8 }} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

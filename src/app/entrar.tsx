import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, H, Icon, Mark, Muted, T } from '@/components/ui';
import { isError, joinCouple, peek, type Peek } from '@/lib/api';
import { useApp } from '@/lib/state';
import { clearJoinCode, track } from '@/lib/track';
import { colors } from '@/theme';
import { OpenInBrowser } from '@/components/OpenInBrowser';

const ERR: Record<string, string> = {
  not_found: 'Esse convite não existe mais. Peça um link novo pro seu amor.',
  full: 'Esse casal já está completo. Se é você num celular novo, peça pro seu amor abrir Ajustes e tocar em "trocou de celular".',
  already_paired: 'Você já está num casal aqui. Desfaça em Ajustes para entrar neste.',
};

/** The partner's landing: who called you, then name + 18+, then straight to today's question. */
export default function Entrar() {
  const { joinCode, setJoinCode, profile, updateProfile, state, setState } = useApp();
  const [who, setWho] = useState<Peek | undefined>(undefined);
  // Pre-filled: the name they already gave here, else the one their partner typed for them.
  const [name, setName] = useState(state.me?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!joinCode) return;
    track('join_view');
    peek(joinCode).then((w) => {
      setWho(w);
      if (w?.hint) setName((n) => n || w.hint || '');
    }).catch(() => setWho(null));
  }, [joinCode]);

  const go = async () => {
    if (!joinCode) return;
    setBusy(true);
    setErr(null);
    try {
      await updateProfile({ ageOk: true, ageConfirmedAt: profile.ageConfirmedAt ?? new Date().toISOString() });
      const r = await joinCouple(joinCode, name.trim());
      if (isError(r)) {
        setErr(ERR[r.error] ?? 'Não deu certo. Tenta de novo?');
        return;
      }
      await clearJoinCode();
      setJoinCode(null);
      setState(r);
      router.replace('/');
    } catch {
      setErr('Sem conexão. Tenta de novo?');
    } finally {
      setBusy(false);
    }
  };

  const skip = async () => {
    await clearJoinCode();
    setJoinCode(null);
    router.replace('/');
  };

  const inviter = who?.name || 'Seu amor';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 18, justifyContent: 'center', maxWidth: 480, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <Mark size={48} />
        {who === null ? (
          <>
            <H>Esse convite não existe mais.</H>
            <Muted>Peça pro seu amor mandar o link de novo, ou comece o casal por aqui.</Muted>
            <Button label="Começar um casal novo" onPress={skip} />
          </>
        ) : (
          <>
            <H size={34}>{inviter} te chamou pro Grudados</H>
            <T style={{ fontSize: 18, color: colors.muted }}>
              Uma pergunta por dia pra vocês dois. Cada um responde no seu celular, e a resposta do outro só aparece quando você responde a sua.
            </T>
            {who?.answered && (
              <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Icon name="lock" size={20} color={colors.accent} />
                <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '600' }}>{inviter} já respondeu a pergunta de hoje.</T>
                <Muted>Responda a sua para ver a resposta.</Muted>
                </View>
              </Card>
            )}
            <OpenInBrowser />
            <View style={{ gap: 6 }}>
              <Muted style={{ fontSize: 13 }}>Seu nome</Muted>
              <TextInput value={name} onChangeText={setName} placeholder="Seu nome ou apelido" maxLength={24} onSubmitEditing={() => name.trim() && go()}
                style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 18, color: colors.text }} />
            </View>
            {err && <T style={{ color: colors.danger }}>{err}</T>}
            <Button label={`Entrar com ${inviter}`} disabled={!name.trim()} busy={busy} onPress={go} />
            <Muted style={{ fontSize: 13, textAlign: 'center' }}>Ao entrar, você confirma que tem 18 anos ou mais e topa o teste fechado do Grudados.</Muted>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

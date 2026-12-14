import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, H, Mark, Muted, T } from '@/components/ui';
import { isError, switchClaim } from '@/lib/api';
import { useApp } from '@/lib/state';
import { clearSwitchCode, track } from '@/lib/track';
import { colors } from '@/theme';

const ERR: Record<string, string> = {
  not_found: 'Esse código não vale mais (dura 24 horas e só serve uma vez). Peça um novo em Ajustes, no celular antigo ou no do seu amor.',
  same_phone: 'Esse código é pra abrir em outro celular, não neste.',
  already_paired: 'Este celular já está num casal. Desfaça em Ajustes antes de voltar pro outro.',
};

/** "Trocar de celular": the new phone takes over a seat in the couple with a one-time code. */
export default function Voltar() {
  const { switchCode, setSwitchCode, profile, updateProfile, setState } = useApp();
  const [code, setCode] = useState(switchCode ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '');

  const go = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await switchClaim(clean);
      if (isError(r)) {
        setErr(ERR[r.error] ?? 'Não deu certo. Tenta de novo?');
        return;
      }
      track('phone_switched');
      if (!profile.ageOk) await updateProfile({ ageOk: true, ageConfirmedAt: new Date().toISOString() });
      await clearSwitchCode();
      setSwitchCode(null);
      setState(r);
      router.replace('/');
    } catch {
      setErr('Sem conexão. Tenta de novo?');
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    await clearSwitchCode();
    setSwitchCode(null);
    router.replace('/');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, gap: 18, justifyContent: 'center', maxWidth: 480, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <Mark size={48} />
        <H size={32}>Voltar pro seu casal</H>
        <T style={{ fontSize: 17, color: colors.muted }}>
          Celular novo? Pegue o código em Ajustes, no celular antigo ou no do seu amor. As respostas e a sequência de vocês vêm junto.
        </T>
        <View style={{ gap: 6 }}>
          <Muted style={{ fontSize: 13 }}>Código</Muted>
          <TextInput value={code} onChangeText={(t) => setCode(t.toUpperCase())} placeholder="Ex.: K7M2PQ9X" autoCapitalize="characters" maxLength={12}
            onSubmitEditing={() => clean.length === 8 && go()}
            style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 22, letterSpacing: 4, color: colors.text }} />
        </View>
        {err && <T style={{ color: colors.danger }}>{err}</T>}
        <Button label="Voltar pro casal" disabled={clean.length !== 8} busy={busy} onPress={go} />
        <Button kind="ghost" label="Começar do zero" onPress={cancel} />
      </ScrollView>
    </SafeAreaView>
  );
}

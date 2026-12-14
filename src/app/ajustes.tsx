import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView } from 'react-native';
import { Button, Card, Muted, T } from '@/components/ui';
import { deleteMe, unpair } from '@/lib/api';
import { inviteLink, openWhatsApp } from '@/lib/share';
import { useApp } from '@/lib/state';
import { colors } from '@/theme';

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
          <Muted>{c.paired ? 'Vocês estão grudados 💛' : `Esperando ${p} entrar.`}</Muted>
          <Muted>{c.premium ? 'Premium: liberado no teste fechado' : 'Plano grátis'}</Muted>
          {!c.paired && (
            <Button kind="wa" label="Reenviar convite" onPress={() => openWhatsApp(`Entra no Grudados comigo 💛 ${inviteLink(c.code)}`, 'invite_again')} style={{ marginTop: 8 }} />
          )}
        </Card>
      )}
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

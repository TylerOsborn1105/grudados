import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, H, Icon, Muted, Over, T, TabBar } from '@/components/ui';
import { answerText, isGratitudeDay, questionFor } from '@/content/day';
import { history, planAdd, planDelete, plans as getPlans, planToggle, type HistoryDay, type Plan } from '@/lib/api';
import { dayLabel } from '@/lib/dates';
import { useApp } from '@/lib/state';
import { track } from '@/lib/track';
import { colors } from '@/theme';

const REACT_ICON: Record<string, 'heart' | 'laugh' | 'handheart' | 'sparkles' | 'flame'> = { '❤️': 'heart', '😂': 'laugh', '🥹': 'handheart', '😮': 'sparkles', '🔥': 'flame' };
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const monthOf = (iso: string) => `${MONTHS.at(Number(iso.slice(5, 7)) - 1)} de ${iso.slice(0, 4)}`;
const mask = (t: string) => { const d = t.replace(/\D/g, '').slice(0, 8); return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/'); };
/** A plan's date may be in the future, unlike parseBR (which only takes past dates). */
const parseFuture = (s: string) => {
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : iso;
};

/** Planos a dois: a shared list; one with a date becomes the countdown on Hoje. */
function Plans() {
  const [list, setList] = useState<Plan[] | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { getPlans().then(setList).catch(() => setList([])); }, []);
  const keep = (r: unknown) => { if (Array.isArray(r)) setList(r as Plan[]); };
  const iso = date ? parseFuture(date) : null;
  const add = async () => {
    if (!title.trim() || (date && !iso)) return;
    setBusy(true);
    try {
      const r = await planAdd(title.trim(), iso);
      if (Array.isArray(r)) { setList(r); setTitle(''); setDate(''); track('plan_add'); }
    } finally {
      setBusy(false);
    }
  };
  const input = { borderWidth: 1, borderColor: colors.hair, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: colors.text, backgroundColor: colors.surface } as const;
  return (
    <Card style={{ gap: 10 }}>
      <Over>Planos a dois</Over>
      <Muted>Viagens, encontros, coisas pra fazer juntos. Com data, vira contagem regressiva no Hoje.</Muted>
      {list?.map((p) => (
        <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: p.done }} onPress={async () => keep(await planToggle(p.id))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={p.done ? 'check' : 'circle'} size={20} color={p.done ? colors.green : colors.muted} />
          </Pressable>
          <Pressable onPress={async () => keep(await planToggle(p.id))} style={{ flex: 1 }}>
            <T style={{ textDecorationLine: p.done ? 'line-through' : 'none', color: p.done ? colors.muted : colors.text }}>{p.title}</T>
            {!!p.day && <Muted style={{ fontSize: 13 }}>{dayLabel(p.day)}</Muted>}
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Apagar" onPress={async () => keep(await planDelete(p.id))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="trash" size={18} color={colors.muted} />
          </Pressable>
        </View>
      ))}
      <TextInput value={title} onChangeText={setTitle} placeholder="Ex.: fim de semana na serra" maxLength={80} style={input} onSubmitEditing={add} />
      <TextInput value={date} onChangeText={(t) => setDate(mask(t))} placeholder="Data (opcional, DD/MM/AAAA)" keyboardType="number-pad" style={input} />
      <Button kind="soft" label="Adicionar" icon="plus" disabled={!title.trim() || (!!date && !iso)} busy={busy} onPress={add} />
      {date.length === 10 && !iso && <Muted style={{ color: colors.danger }}>Essa data não existe.</Muted>}
    </Card>
  );
}

/** Nossa história: every day the two of them answered, newest first, by month. The longer they stay, the more it holds. */
export default function Nos() {
  const { state } = useApp();
  const [days, setDays] = useState<HistoryDay[] | null>(null);
  useEffect(() => { history().then(setDays).catch(() => setDays([])); }, []);
  const p = state.couple?.partnerName || 'Seu amor';
  const both = days?.filter((d) => d.partner).length ?? 0;

  let lastMonth = '';
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
    <ScrollView contentContainerStyle={{ padding: 18, gap: 14, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      <H size={26}>Nossa história</H>
      {!!both && <Muted>{both === 1 ? '1 pergunta respondida juntos até aqui.' : `${both} perguntas respondidas juntos até aqui.`}</Muted>}
      {state.couple?.paired && <Plans />}
      {!days && <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />}
      {days?.length === 0 && <Muted>A história de vocês começa na primeira pergunta. Cada resposta fica guardada aqui.</Muted>}
      {days?.map((d) => {
        const m = monthOf(d.day);
        const head = m !== lastMonth;
        lastMonth = m;
        return (
          <View key={d.day} style={{ gap: 8 }}>
            {head && <Over style={{ marginTop: 8 }}>{m}</Over>}
            <Card style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Muted style={{ fontSize: 12 }}>{dayLabel(d.day)}</Muted>
                {isGratitudeDay(d.day) && <Muted style={{ fontSize: 12, color: colors.accent }}>Domingo de gratidão</Muted>}
              </View>
              <T style={{ fontWeight: '700' }}>{questionFor(d.q, d.day)}</T>
              <View style={{ gap: 6 }}>
                <T><T style={{ fontWeight: '700' }}>Você: </T>{answerText(d.q, d.mine, d.day)}</T>
                <T style={{ color: d.partner ? colors.text : colors.muted }}>
                  <T style={{ fontWeight: '700' }}>{p}: </T>{answerText(d.q, d.partner, d.day) ?? 'não respondeu'}
                </T>
              </View>
              {(d.my_reaction || d.partner_reaction) && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {[d.my_reaction, d.partner_reaction].filter(Boolean).map((r, i) => (
                    <Icon key={i} name={REACT_ICON[r!] ?? 'heart'} size={16} color={colors.accent} fill={r === '❤️' ? colors.accent : undefined} />
                  ))}
                </View>
              )}
            </Card>
          </View>
        );
      })}
    </ScrollView>
    <TabBar />
    </SafeAreaView>
  );
}

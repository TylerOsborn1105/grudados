import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, H, Icon, Muted, Over, T, TabBar } from '@/components/ui';
import { answerText, isGratitudeDay, questionFor } from '@/content/day';
import { history, type HistoryDay } from '@/lib/api';
import { dayLabel } from '@/lib/dates';
import { useApp } from '@/lib/state';
import { colors } from '@/theme';

const REACT_ICON: Record<string, 'heart' | 'laugh' | 'handheart' | 'sparkles' | 'flame'> = { '❤️': 'heart', '😂': 'laugh', '🥹': 'handheart', '😮': 'sparkles', '🔥': 'flame' };
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const monthOf = (iso: string) => `${MONTHS.at(Number(iso.slice(5, 7)) - 1)} de ${iso.slice(0, 4)}`;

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

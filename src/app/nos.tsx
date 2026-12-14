import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { Card, H, Muted, T, TabBar } from '@/components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';
import { answerText, questionFor } from '@/content/day';
import { history, type HistoryDay } from '@/lib/api';
import { dayLabel } from '@/lib/dates';
import { useApp } from '@/lib/state';
import { colors } from '@/theme';

export default function Nos() {
  const { state } = useApp();
  const [days, setDays] = useState<HistoryDay[] | null>(null);
  useEffect(() => { history().then(setDays).catch(() => setDays([])); }, []);
  const p = state.couple?.partnerName || 'Seu amor';

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
    <ScrollView contentContainerStyle={{ padding: 18, gap: 14, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      <H size={26}>Nós</H>
      {!days && <ActivityIndicator style={{ marginTop: 40 }} color={colors.accent} />}
      {days?.length === 0 && <Muted>As respostas de vocês vão aparecer aqui, dia após dia.</Muted>}
      {days?.map((d) => (
        <Card key={d.day} style={{ gap: 10 }}>
          <Muted style={{ fontSize: 12 }}>{dayLabel(d.day)}</Muted>
          <T style={{ fontWeight: '700' }}>{questionFor(d.q)}</T>
          <View style={{ gap: 6 }}>
            <T><T style={{ fontWeight: '700' }}>Você: </T>{answerText(d.q, d.mine)}</T>
            <T style={{ color: d.partner ? colors.text : colors.muted }}>
              <T style={{ fontWeight: '700' }}>{p}: </T>{answerText(d.q, d.partner) ?? 'não respondeu'}
            </T>
          </View>
        </Card>
      ))}
    </ScrollView>
    <TabBar />
    </SafeAreaView>
  );
}

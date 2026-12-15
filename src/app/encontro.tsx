import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Lock } from '@/components/Lock';
import { Button, Card, H, Icon, Muted, Over, Row, T, TabBar } from '@/components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';
import { allDecks, FREE_CARDS, isNewDeck, nextDeck, type Deck } from '@/content/questions';
import { dayOf, door as doorRef, isOpen, openDoor } from '@/lib/doors';
import { useApp } from '@/lib/state';
import { track } from '@/lib/track';
import { colors } from '@/theme';

/** Date night: one phone between the two of you, cards read out loud. FREE_CARDS per deck are open; the rest is Premium. */
export default function Encontro() {
  const { state } = useApp();
  const night = doorRef('deck', state);
  const premium = !!state.couple && isOpen(state, 'deck', night.key);
  const today = dayOf(state);
  const decks = allDecks(today);
  // A short list: the newest calendar deck plus the core three; everything else folds under "Mais baralhos".
  const CORE = ['noite', 'provavel', 'pazes'];
  const top = [decks[0], ...decks.filter((d) => CORE.includes(d.id) && d !== decks[0])];
  const rest = decks.filter((d) => !top.includes(d));
  const [all, setAll] = useState(false);
  const coming = nextDeck(today);
  const { deck: wanted } = useLocalSearchParams<{ deck?: string }>();
  // Opened from "Baralho novo" on Hoje: go straight into that deck.
  const [deck, setDeck] = useState<Deck | null>(() => decks.find((d) => d.id === wanted) ?? null);
  const [i, setI] = useState(0);

  if (!deck) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 22, paddingBottom: 32, gap: 18, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <Over>Modo encontro</Over>
        <H size={30}>Um celular entre vocês dois.</H>
        <Muted>Uma pergunta por vez, em voz alta. {premium ? 'Tudo liberado.' : `${FREE_CARDS} perguntas grátis em cada baralho.`}</Muted>
        <View>
          {(all ? [...top, ...rest] : top).map((d) => (
            <Row key={d.id} icon={d.icon} title={d.title} detail={d.blurb} tag={isNewDeck(d, today) ? 'NOVO' : premium ? undefined : `${d.cards.length}`}
              onPress={() => { track('deck_open', { deck: d.id }); setDeck(d); setI(0); }} />
          ))}
          {!all && <Row icon="plus" title={`Mais ${rest.length} baralhos`} detail="Sonhos, à distância, fé, dinheiro e mais." onPress={() => { track('decks_more'); setAll(true); }} />}
          <Row icon="flame" title="Modo Picante" detail="Pra reacender a intimidade. Seu sim fica em segredo até os dois toparem." tag="18+" onPress={() => openDoor(doorRef('spicy', state))} last />
        </View>
        {coming && (
          <Card style={{ backgroundColor: 'transparent', flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Icon name={coming.icon} size={22} color={colors.muted} />
            <View style={{ flex: 1, gap: 2 }}>
              <Over>Próximo baralho · {untilLabel(today, coming.from!)}</Over>
              <T style={{ fontWeight: '600' }}>{coming.title}</T>
              <Muted style={{ fontSize: 13 }}>{coming.blurb} Todo mês chega um baralho novo.</Muted>
            </View>
          </Card>
        )}
      </ScrollView>
      <TabBar />
      </SafeAreaView>
    );
  }

  const locked = !premium && i >= FREE_CARDS;
  const next = () => {
    track('card_next', { deck: deck.id, i });
    if (!premium && i + 1 >= FREE_CARDS) {
      setI(i + 1);
      return;
    }
    setI((i + 1) % deck.cards.length);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
    <View style={{ flex: 1, padding: 20, gap: 16, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
      <Pressable onPress={() => setDeck(null)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="chevron" size={18} color={colors.muted} /></View>
        <Muted>Baralhos</Muted>
      </Pressable>
      <Over style={{ textAlign: 'center' }}>{deck.title} · {Math.min(i + 1, deck.cards.length)} de {deck.cards.length}</Over>
      <Card style={{ flex: 1, justifyContent: 'center', padding: 28, minHeight: 300 }}>
        {locked ? (
          state.couple ? <Lock s={state} d={{ ...night, title: `Mais ${deck.cards.length - FREE_CARDS} perguntas esperando por vocês`, teaser: 'Todos os baralhos liberados a noite inteira.' }} /> : null
        ) : (
          <H size={28} style={{ textAlign: 'center' }}>{deck.cards[i]}</H>
        )}
      </Card>
      {!locked && <Button label="Próxima" onPress={next} />}
    </View>
    </SafeAreaView>
  );
}

/** "chega em 12 dias" / "chega amanhã". */
function untilLabel(today: string, from: string) {
  const n = Math.round((Date.parse(`${from}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 864e5);
  if (n <= 1) return 'chega amanhã';
  if (n <= 31) return `chega em ${n} dias`;
  return `chega em ${new Date(`${from}T12:00:00Z`).toLocaleDateString('pt-BR', { month: 'long', timeZone: 'UTC' })}`;
}

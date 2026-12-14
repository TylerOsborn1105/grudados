import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Lock } from '@/components/Lock';
import { Button, Card, H, Muted, T, TabBar } from '@/components/ui';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DECKS, FREE_CARDS, type Deck } from '@/content/questions';
import { door as doorRef, isOpen, openDoor } from '@/lib/doors';
import { useApp } from '@/lib/state';
import { track } from '@/lib/track';
import { colors } from '@/theme';

/** Date night: one phone between the two of you, cards read out loud. FREE_CARDS per deck are open; the rest is Premium. */
export default function Encontro() {
  const { state } = useApp();
  const night = doorRef('deck', state);
  const premium = !!state.couple && isOpen(state, 'deck', night.key);
  const [deck, setDeck] = useState<Deck | null>(null);
  const [i, setI] = useState(0);

  if (!deck) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 14, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <H size={26}>Modo encontro</H>
        <Muted>Um celular entre vocês dois. Uma pergunta por vez, em voz alta.</Muted>
        {DECKS.map((d) => (
          <Pressable key={d.id} accessibilityRole="button" onPress={() => { track('deck_open', { deck: d.id }); setDeck(d); setI(0); }}>
            <Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
              <T style={{ fontSize: 32 }}>{d.emoji}</T>
              <View style={{ flex: 1 }}>
                <T style={{ fontWeight: '700', fontSize: 18 }}>{d.title}</T>
                <Muted>{d.blurb}</Muted>
                <Muted style={{ fontSize: 12, marginTop: 2 }}>{premium ? `${d.cards.length} perguntas` : `${FREE_CARDS} grátis · ${d.cards.length} no Premium`}</Muted>
              </View>
            </Card>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={() => openDoor(doorRef('spicy', state))}>
          <Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <T style={{ fontSize: 32 }}>🔥</T>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '700', fontSize: 18 }}>Modo Picante</T>
              <Muted>Pra esquentar. Só abre se os dois toparem. 18+</Muted>
            </View>
          </Card>
        </Pressable>
        <Card style={{ backgroundColor: colors.surfaceHigh, borderColor: colors.surfaceHigh }}>
          <T style={{ fontWeight: '700' }}>Em breve</T>
          <Muted>Dia dos Namorados · Viagem a dois · Primeiro ano juntos</Muted>
        </Card>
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
      <Pressable onPress={() => setDeck(null)}><Muted>← Baralhos</Muted></Pressable>
      <Muted style={{ textAlign: 'center' }}>{deck.emoji} {deck.title} · {Math.min(i + 1, deck.cards.length)}/{deck.cards.length}</Muted>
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

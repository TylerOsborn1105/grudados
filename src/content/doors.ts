// Content behind the paid "doors". Same rules as questions.ts: gender-neutral, never reorder or delete.
// Spicy is flirty, never explicit (Tyler, Dec 14): we start the flirt, the couple takes it from there.
// No question describes a sex act; nothing that would break Play's sexual-content policy or TikTok's.

export const SPICY: string[] = [
  'Qual foi a primeira vez que você pensou "quero beijar essa pessoa"?',
  'Que roupa minha mexe com você?',
  'Qual parte do meu corpo você mais gosta de olhar quando eu não tô vendo?',
  'Conta um sonho com a gente que você nunca me contou.',
  'Onde foi o beijo mais inesquecível que a gente já deu?',
  'O que eu faço que te deixa sem graça (do jeito bom)?',
  'Qual elogio meu você nunca esquece?',
  'Que lugar inusitado você já pensou em me beijar?',
  'Qual é a sua lembrança favorita de uma noite nossa?',
  'O que você nunca teve coragem de me pedir?',
  'Que perfume ou cheiro te faz lembrar de mim?',
  'Descreve, em três palavras, como eu fico quando acordo.',
  'Qual mensagem minha você releu mais de uma vez?',
  'Se eu te mandasse uma foto agora, qual você ia querer que fosse?',
  'Que música você colocaria numa noite só nossa?',
  'Qual foi a vez que você mais ficou com vontade de mim em público?',
  'O que te deixa mais com saudade do meu toque?',
  'Escolha: banho juntos, massagem ou dança na sala?',
  'Qual fantasia boba (e fofa) você tem com a gente numa viagem?',
  'Quando foi que eu te surpreendi de um jeito que você não esperava?',
  'O que você quer que eu faça mais vezes?',
  'Qual o seu jeito favorito de eu te acordar?',
  'Me dá uma nota de 0 a 10 pro nosso último beijo. E por quê?',
  'O que você acha mais atraente no meu jeito de ser?',
  'Se hoje à noite fosse só nossa, como ela começaria?',
  'Qual foi o momento em que você se sentiu mais desejado(a) por mim?',
  'Que apelido carinhoso você queria que eu usasse só entre nós?',
  'O que você ia querer ouvir de mim agora, bem baixinho?',
  'Qual a coisa mais ousada que você já pensou em fazer comigo (mas não fez)?',
  'Termine a frase: "Hoje eu tô com vontade de..."',
];

/** Spicy mode: the first card is free, the rest open for the night. */
export const SPICY_FREE = 1;

/** "Ir mais fundo": 3 follow-ups after the reveal. Day q uses DEEPER[(q*3 + k) % length]. */
export const DEEPER: string[] = [
  'Por que você acha que respondeu isso?',
  'Isso já foi diferente pra você? Quando mudou?',
  'O que eu posso fazer essa semana pra isso acontecer mais?',
  'Qual é a primeira lembrança que vem quando você pensa nisso?',
  'Tem alguma coisa sobre isso que você nunca me disse?',
  'Como sua família lidava com isso quando você era criança?',
  'O que você sentiu lendo a minha resposta?',
  'Isso te dá mais saudade ou mais vontade de fazer planos?',
  'Se a gente fosse levar isso a sério, qual seria o primeiro passo?',
  'Do que você teria medo, se isso mudasse?',
  'Qual parte da minha resposta te surpreendeu?',
  'O que você queria que eu tivesse respondido?',
  'Como isso aparece no nosso dia a dia?',
  'Daqui a 5 anos, você acha que vai responder igual?',
  'O que essa resposta diz sobre o que você precisa agora?',
  'Me conta uma história que tenha a ver com isso.',
  'Que pergunta você quer me fazer sobre isso?',
  'De 0 a 10, quanto isso importa pra você? Por quê?',
  'O que te deixa mais feliz nessa resposta?',
  'Isso tem a ver com algum momento difícil que a gente passou?',
  'Se você pudesse mudar uma coisa sobre isso, qual seria?',
];

/** Guessing days: each answers for themselves and guesses the other. Two days a week (q % 7 = 3 or 6). */
export type Guess = { q: string; options: string[] };
export const GUESS: Guess[] = [
  { q: 'Sábado livre. O que você escolhe?', options: ['Sofá e série', 'Rolê com amigos', 'Passeio ao ar livre', 'Dormir até tarde'] },
  { q: 'Qual comida você comeria todo dia?', options: ['Pizza', 'Hambúrguer', 'Japonesa', 'Comida de mãe'] },
  { q: 'Como você fica com fome?', options: ['Bravo(a)', 'Quieto(a)', 'Dramático(a)', 'Normal, juro'] },
  { q: 'Qual viagem você toparia agora?', options: ['Praia no Nordeste', 'Europa', 'Serra com lareira', 'Disney'] },
  { q: 'Qual é a sua linguagem do amor?', options: ['Palavras', 'Toque', 'Presentes', 'Tempo junto'] },
  { q: 'Depois de uma briga, você...', options: ['Preciso de espaço', 'Quero conversar na hora', 'Faço piada', 'Peço desculpa primeiro'] },
  { q: 'Qual superpoder você escolheria?', options: ['Voar', 'Ler mentes', 'Teletransporte', 'Parar o tempo'] },
  { q: 'Que horas você acordaria se pudesse?', options: ['Antes das 8', '8 às 10', '10 ao meio-dia', 'Depois do almoço'] },
  { q: 'Qual presente te ganha?', options: ['Uma carta', 'Uma experiência', 'Algo que eu queria', 'Comida'] },
  { q: 'Em festa, você é...', options: ['Quem dança', 'Quem conversa no canto', 'Quem vai embora cedo', 'Quem fica até o fim'] },
  { q: 'Qual é o seu maior vício?', options: ['Celular', 'Café', 'Doce', 'Séries'] },
  { q: 'Se você ganhasse na loteria, a primeira coisa seria...', options: ['Casa', 'Viagem', 'Ajudar a família', 'Largar o trabalho'] },
  { q: 'O que mais te irrita no dia a dia?', options: ['Barulho', 'Atraso', 'Bagunça', 'Gente lenta'] },
  { q: 'Qual estação é a sua?', options: ['Verão', 'Outono', 'Inverno', 'Primavera'] },
  { q: 'Num filme, você chora em...', options: ['Todo filme', 'Só nos tristes', 'Desenho animado', 'Nunca (diz)'] },
  { q: 'Qual bicho você seria?', options: ['Gato', 'Cachorro', 'Preguiça', 'Leão'] },
  { q: 'Como você gosta de receber carinho?', options: ['Cafuné', 'Abraço apertado', 'Beijo na testa', 'Mão dada'] },
  { q: 'Qual é o seu lado da cama?', options: ['Esquerdo', 'Direito', 'O meio', 'O do meu amor'] },
  { q: 'Em quem você confia pra um segredo?', options: ['No meu amor', 'Melhor amigo(a)', 'Família', 'Ninguém'] },
  { q: 'O que você faria num dia sem celular?', options: ['Ler', 'Cozinhar', 'Sair andando', 'Surtar'] },
];

export const isGuessDay = (q: number) => q % 7 === 3 || q % 7 === 6;
export const guessFor = (q: number) => GUESS[(Math.floor(q / 7) * 2 + (q % 7 === 6 ? 1 : 0)) % GUESS.length];

/** Guess answers are stored as JSON in the answer body. */
export type GuessBody = { me: number; guess: number };
export const parseGuess = (s: string | null): GuessBody | null => {
  if (!s) return null;
  try {
    const x = JSON.parse(s);
    return typeof x?.me === 'number' && typeof x?.guess === 'number' ? x : null;
  } catch {
    return null;
  }
};

/** Milestone days on the couple's own clock (from "desde quando"). */
export const MILESTONES = [100, 200, 365, 500, 730, 1000, 1095, 1500, 1825, 2000];
export const MILESTONE_QS: string[] = [
  'O que mudou em você desde que a gente começou?',
  'Qual foi o nosso melhor momento até aqui?',
  'O que você quer que a gente viva até o próximo marco?',
];

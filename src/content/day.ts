import { guessFor, isGuessDay, parseGuess } from './doors';
import { DAILY } from './questions';

/**
 * Domingo de gratidão: every Sunday the question is a thank-you. Saying what the partner DID (not how it
 * helped you) is what strengthens couples in Algoe's studies, so every prompt asks about the other's actions.
 */
export const GRATITUDE: string[] = [
  'O que eu fiz essa semana que fez diferença pra você?',
  'Que gesto meu, por menor que seja, você reparou essa semana?',
  'Em que momento da semana você sentiu que eu tava do seu lado?',
  'O que eu fiz essa semana que te fez sorrir?',
  'Que jeito meu de cuidar de você apareceu essa semana?',
  'Qual momento nosso dessa semana você quer guardar?',
  'Pelo que você quer me agradecer hoje?',
  'Que coisa simples que eu fiz essa semana valeu ouro?',
];

/** Sundays (by the couple's own calendar day). */
export const isGratitudeDay = (day?: string | null) => !!day && new Date(`${day}T12:00:00Z`).getUTCDay() === 0;
/** A guessing day that falls on a Sunday gives way to gratitude. */
export const isGuessOn = (q: number, day?: string | null) => isGuessDay(q) && !isGratitudeDay(day);

/** Day q's question text: gratitude on Sundays, else daily or guessing. */
export function questionFor(q: number, day?: string | null) {
  if (isGratitudeDay(day)) return GRATITUDE[Math.floor(Date.parse(`${day}T12:00:00Z`) / (7 * 864e5)) % GRATITUDE.length];
  return isGuessDay(q) ? guessFor(q).q : DAILY[q % DAILY.length];
}

/** An answer as people read it: guessing answers are stored as JSON choices. */
export function answerText(q: number, body: string | null, day?: string | null): string | null {
  if (!body) return body;
  const g = isGuessOn(q, day) ? parseGuess(body) : null;
  return g ? guessFor(q).options[g.me] ?? body : body;
}

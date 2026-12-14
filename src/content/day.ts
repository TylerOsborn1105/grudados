import { guessFor, isGuessDay, parseGuess } from './doors';
import { DAILY } from './questions';

/** Day q's question text, daily or guessing. */
export const questionFor = (q: number) => (isGuessDay(q) ? guessFor(q).q : DAILY[q % DAILY.length]);

/** An answer as people read it: guessing answers are stored as JSON choices. */
export function answerText(q: number, body: string | null): string | null {
  if (!body) return body;
  const g = isGuessDay(q) ? parseGuess(body) : null;
  return g ? guessFor(q).options[g.me] ?? body : body;
}

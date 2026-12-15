import type { IconName } from '@/components/Icon';

import { router } from 'expo-router';
import { MILESTONES } from '@/content/doors';
import type { State } from './api';
import { daysSince, monthsLabel } from './dates';

// The paid "doors" around the free daily ritual. Every one costs R$4,90 once (fake door in the test),
// opens with a welcome gift, or comes with Premium.

export type DoorId = 'spicy' | 'deeper' | 'recap' | 'milestone' | 'rescue' | 'deck' | 'night' | 'year';
export type DoorRef = { door: DoorId; key: string; icon: IconName; title: string; teaser: string; price: string };

export const PRICE = 'R$ 4,90';

export const PRICE_NIGHT = 'R$ 9,90';

/** Doors that "Noite completa" opens for the same day. */
export const NIGHT_DOORS: DoorId[] = ['spicy', 'deck', 'deeper'];

export const isOpen = (s: State, door: DoorId, key: string) =>
  !!s.couple?.premium || !!s.couple?.unlocks?.includes(`${door}:${key}`) ||
  (NIGHT_DOORS.includes(door) && !!s.couple?.unlocks?.includes(`night:${key}`));

/** Retrospectiva of the year: on sale through December and the first half of January. */
export const yearOnSale = (now = new Date()) => now.getMonth() === 11 || (now.getMonth() === 0 && now.getDate() <= 15);
export const recapYear = (now = new Date()) => String(now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear());

const parse = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The couple's day (from the server, in their time zone). */
export const dayOf = (s: State) => s.today?.day ?? iso(new Date());

/** The mesversário that happened in the last 3 days (including today), if any. */
export function recentMesversario(s: State): { key: string; months: number } | null {
  const start = s.couple?.startedOn;
  if (!start) return null;
  const st = parse(start);
  const today = parse(dayOf(s));
  for (let back = 0; back <= 3; back++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    if (d.getDate() !== Math.min(st.getDate(), last)) continue;
    const months = (d.getFullYear() - st.getFullYear()) * 12 + (d.getMonth() - st.getMonth());
    if (months >= 1) return { key: iso(d).slice(0, 7), months };
  }
  return null;
}

/** A milestone (100 days, 1 year...) reached in the last 3 days. */
export function recentMilestone(s: State): number | null {
  const days = daysSince(s.couple?.startedOn ?? null);
  if (days === null) return null;
  return MILESTONES.find((m) => days >= m && days - m <= 3) ?? null;
}

export const isWeekendNight = (now = new Date()) => (now.getDay() === 5 || now.getDay() === 6) && now.getHours() >= 18;

export function door(door: DoorId, s: State, key?: string): DoorRef {
  const p = s.couple?.partnerName || 'seu amor';
  const day = dayOf(s);
  switch (door) {
    case 'spicy':
      return { door, key: key ?? day, icon: 'flame', title: 'Modo Picante', teaser: `Perguntas pra reacender a intimidade com ${p}. Só abre se os dois toparem.`, price: `${PRICE} esta noite` };
    case 'deeper':
      return { door, key: key ?? day, icon: 'waves', title: 'Ir mais fundo', teaser: 'Mais 3 perguntas sobre a resposta de hoje, pra conversar com calma.', price: `${PRICE} hoje` };
    case 'recap': {
      const m = recentMesversario(s);
      return { door, key: key ?? m?.key ?? day.slice(0, 7), icon: 'calendar', title: m ? `Retrospectiva de ${monthsLabel(m.months)}` : 'Retrospectiva do mês', teaser: 'O mês de vocês, a partir das respostas dos dois.', price: PRICE };
    }
    case 'milestone': {
      const m = key ? Number(key) : recentMilestone(s) ?? 100;
      return { door, key: String(m), icon: 'trophy', title: `${m.toLocaleString('pt-BR')} dias juntos`, teaser: 'Um marco desses merece perguntas especiais.', price: PRICE };
    }
    case 'rescue':
      return { door, key: key ?? s.rescue?.day ?? day, icon: 'buoy', title: `Salvar a sequência de ${s.rescue?.streak ?? ''} dias`, teaser: 'Ontem passou batido. Dá pra recuperar a sequência de vocês.', price: PRICE };
    case 'deck':
      return { door, key: key ?? day, icon: 'wine', title: 'Modo encontro liberado', teaser: 'Todos os baralhos, a noite inteira.', price: `${PRICE} esta noite` };
    case 'night':
      return { door, key: key ?? day, icon: 'moon', title: 'Noite completa', teaser: 'Modo Picante, todos os baralhos e Ir mais fundo, a noite inteira.', price: `${PRICE_NIGHT} esta noite` };
    case 'year': {
      const y = key ?? recapYear();
      return { door, key: y, icon: 'party', title: `Retrospectiva ${y} de vocês`, teaser: `O ano de vocês em respostas, pronto pra postar nos stories.`, price: PRICE_NIGHT };
    }
  }
}

/** The door that follows today's reveal: recap or milestone when due, spicy on weekend nights, otherwise "go deeper". */
export function doorOfTheDay(s: State): DoorRef {
  if (recentMesversario(s)) return door('recap', s);
  if (recentMilestone(s)) return door('milestone', s);
  if (isWeekendNight()) return door('spicy', s);
  return door('deeper', s);
}

export const openDoor = (d: { door: DoorId; key: string }) => router.push({ pathname: '/porta', params: { door: d.door, key: d.key } });

/** Gift-giving season: Natal (Dec 1-25) and Dia dos Namorados (Jun 1-12). */
export function giftSeason(now = new Date()): string | null {
  if (now.getMonth() === 11 && now.getDate() <= 25) return 'Natal';
  if (now.getMonth() === 5 && now.getDate() <= 12) return 'Dia dos Namorados';
  return null;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

/** Days the partner has been quiet (0 if they answered today or within the last day). Buy prompts step aside after 2. */
export function partnerQuietDays(s: State): number {
  const c = s.couple;
  if (!c?.paired || !s.today || s.today.partnerAnswered) return 0;
  const n = daysBetween(c.partnerLast ?? c.createdDay, s.today.day);
  return n >= 2 ? n : 0;
}

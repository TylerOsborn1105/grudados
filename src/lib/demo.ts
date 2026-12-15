import AsyncStorage from '@react-native-async-storage/async-storage';
import { isGuessDay } from '@/content/doors';
import { SUPABASE_URL } from './config';

// Demo mode: with no Supabase configured, the whole app runs in the browser against a pretend partner,
// so the flow can be clicked through (and shown) before any backend exists.
export const DEMO = !SUPABASE_URL;

type Answer = { day: string; q: number; me?: string; them?: string; myReaction?: string; theirReaction?: string };
type Db = {
  couple: null | { code: string; startedOn: string | null; status: string | null; premium: boolean; paired: boolean; partnerName: string; myName: string; iStarted: boolean; createdDay: string; photoMe?: string | null; pairBonus?: boolean;
    gifts?: number; giftsUntil?: string | null; giftsGiven?: boolean; unlocks?: string[]; spicyMe?: boolean; partnerSpicy?: boolean };
  answers: Answer[];
};

const KEY = 'gr_demo_v1';
const listeners = new Set<() => void>();
export const onDemoChange = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

const PARTNER_LINES = [
  'Seu sorriso, de longe. Juro.',
  'Aquela do carro, você sabe qual',
  'O dia da chuva no show. Melhor dia.',
  'Ficar de pijama o dia inteiro com você e pedir pizza.',
  'Quando você fala sozinho(a) cozinhando',
];

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

async function load(): Promise<Db> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  return raw ? JSON.parse(raw) : { couple: null, answers: [] };
}
async function save(db: Db) {
  await AsyncStorage.setItem(KEY, JSON.stringify(db)).catch(() => {});
  listeners.forEach((l) => l());
}

function state(db: Db) {
  const c = db.couple;
  if (!c) return { couple: null };
  const d = today();
  const a = db.answers.find((x) => x.day === d);
  let streak = 0;
  for (let i = a?.me && a?.them ? 0 : 1; ; i++) {
    const day = new Date(Date.now() - i * 86400000);
    const k = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    const x = db.answers.find((y) => y.day === k);
    if (x?.me && x?.them) streak++;
    else break;
  }
  return {
    me: { name: c.myName, spicy: !!c.spicyMe },
    couple: {
      code: c.code, startedOn: c.startedOn, status: c.status, premium: c.premium, paired: c.paired, partnerName: c.partnerName, iStarted: c.iStarted, createdDay: c.createdDay,
      starterName: c.iStarted ? c.myName : c.partnerName, partnerSpicy: !!c.partnerSpicy && !!c.spicyMe,
      partnerLast: db.answers.filter((x) => x.them).map((x) => x.day).sort().at(-1) ?? null,
      gifts: c.giftsUntil && Date.parse(c.giftsUntil) > Date.now() ? c.gifts ?? 0 : 0, giftsUntil: c.giftsUntil ?? null, giftsGiven: !!c.giftsGiven, unlocks: c.unlocks ?? [],
    },
    rescue: null,
    today: {
      day: d, q: daysBetween(c.createdDay, d), mine: a?.me ?? null, myReaction: a?.myReaction ?? null,
      partnerAnswered: !!a?.them, partner: a?.me ? a?.them ?? null : null, partnerReaction: a?.me ? a?.theirReaction ?? null : null,
    },
    streak,
    daysTogether: db.answers.filter((x) => x.me && x.them).length,
  };
}

/** The pretend partner answers a few seconds after you. */
function partnerAnswersSoon() {
  setTimeout(async () => {
    const db = await load();
    if (!db.couple?.paired) return;
    const d = today();
    let a = db.answers.find((x) => x.day === d);
    if (!a) { a = { day: d, q: daysBetween(db.couple.createdDay, d) }; db.answers.push(a); }
    if (a.them) return;
    a.them = isGuessDay(a.q) ? JSON.stringify({ me: a.q % 4, guess: (a.q + 1) % 4 }) : PARTNER_LINES[a.q % PARTNER_LINES.length];
    await save(db);
  }, 5000);
}

export async function demo(fn: string, args: Record<string, unknown>): Promise<unknown> {
  const db = await load();
  switch (fn) {
    case 'gr_state':
      return state(db);
    case 'gr_create': {
      if (!db.couple) {
        db.couple = {
          code: 'demo42', startedOn: (args.p_started_on as string) ?? null, status: (args.p_status as string) ?? null, premium: false,
          paired: false, partnerName: String(args.p_partner || 'Seu amor'), myName: String(args.p_name || 'Você'), iStarted: true, createdDay: today(),
        };
        await save(db);
      }
      return state(db);
    }
    case 'demo_partner_join': {
      if (db.couple && !db.couple.paired) {
        setTimeout(async () => {
          const d2 = await load();
          if (!d2.couple) return;
          d2.couple.paired = true;
          if (d2.couple.giftsGiven && !d2.couple.pairBonus) { d2.couple.gifts = (d2.couple.gifts ?? 0) + 1; d2.couple.pairBonus = true; }
          await save(d2);
          if (d2.answers.find((x) => x.day === today())?.me) partnerAnswersSoon();
        }, 4000);
      }
      return state(db);
    }
    case 'gr_peek':
      return { name: 'Ana', hint: 'Bruno', full: false, answered: true };
    case 'gr_join': {
      db.couple = { code: String(args.p_code), startedOn: '2024-03-09', status: 'namorando', premium: false, paired: true, partnerName: 'Ana', myName: String(args.p_name || 'Você'), iStarted: false, createdDay: today() };
      db.answers = [{ day: today(), q: 0, them: 'Seu jeito de rir alto no meio do bar. Eu pensei: quero essa pessoa por perto.' }];
      await save(db);
      return state(db);
    }
    case 'gr_answer': {
      if (!db.couple) return { error: 'no_couple' };
      const d = today();
      let a = db.answers.find((x) => x.day === d);
      if (!a) { a = { day: d, q: daysBetween(db.couple.createdDay, d) }; db.answers.push(a); }
      if (!(a.me && a.them)) a.me = String(args.p_text).trim();
      await save(db);
      if (db.couple.paired && !a.them) partnerAnswersSoon();
      return state(db);
    }
    case 'gr_react': {
      const a = db.answers.find((x) => x.day === today());
      if (a) { a.myReaction = String(args.p_emoji); await save(db); }
      return state(db);
    }
    case 'gr_history':
      return db.answers.filter((a) => a.me).sort((x, y) => (x.day < y.day ? 1 : -1))
        .map((a) => ({ day: a.day, q: a.q, mine: a.me, my_reaction: a.myReaction ?? null, partner: a.them ?? null, partner_reaction: a.theirReaction ?? null }));
    case 'gr_premium':
      if (db.couple) { db.couple.premium = true; await save(db); }
      return state(db);
    case 'gr_welcome_gifts':
      if (db.couple && !db.couple.giftsGiven) {
        Object.assign(db.couple, { gifts: db.couple.paired ? 3 : 2, pairBonus: db.couple.paired, giftsUntil: new Date(Date.now() + 7 * 86400000).toISOString(), giftsGiven: true });
        await save(db);
      }
      return state(db);
    case 'gr_unlock': {
      if (!db.couple) return { error: 'no_couple' };
      const k = `${args.p_door}:${args.p_key}`;
      db.couple.unlocks = db.couple.unlocks ?? [];
      if (db.couple.unlocks.includes(k)) return state(db);
      if (args.p_via === 'gift') {
        if (!state(db).couple?.gifts) return { error: 'no_gifts' };
        db.couple.gifts = (db.couple.gifts ?? 0) - 1;
      }
      db.couple.unlocks.push(k);
      await save(db);
      return state(db);
    }
    case 'gr_photos':
      return { me: db.couple?.photoMe ?? null, partner: null };
    case 'gr_set_photo':
      if (db.couple) { db.couple.photoMe = (args.p_photo as string) ?? null; await save(db); }
      return { me: db.couple?.photoMe ?? null, partner: null };
    case 'gr_set_started':
      if (db.couple) { db.couple.startedOn = (args.p_started_on as string) ?? null; await save(db); }
      return state(db);
    case 'gr_spicy':
      if (db.couple) {
        db.couple.spicyMe = !!args.p_on;
        await save(db);
        if (db.couple.spicyMe && !db.couple.partnerSpicy) {
          setTimeout(async () => { const d2 = await load(); if (d2.couple) { d2.couple.partnerSpicy = true; await save(d2); } }, 4000);
        }
      }
      return state(db);
    case 'gr_share': {
      const sh = (db as unknown as { share?: Record<string, boolean> }).share ?? {};
      const day = String(args.p_day);
      if (args.p_on !== null && args.p_on !== undefined) {
        sh[day] = !!args.p_on;
        (db as unknown as { share: Record<string, boolean> }).share = sh;
        await save(db);
      }
      // Demo: the partner always says yes.
      return { me: !!sh[day], partner: true };
    }
    case 'gr_plans_list':
    case 'gr_plan': {
      const box = db as unknown as { plans?: { id: string; title: string; day: string | null; done: boolean; mine: boolean }[] };
      const list = box.plans ?? [{ id: 'p1', title: 'Viagem pra praia', day: null, done: false, mine: false }];
      if (fn === 'gr_plan') {
        if (args.p_action === 'add') list.push({ id: `p${Date.now()}`, title: String(args.p_title), day: (args.p_day as string) ?? null, done: false, mine: true });
        if (args.p_action === 'toggle') { const it = list.find((x) => x.id === args.p_id); if (it) it.done = !it.done; }
        if (args.p_action === 'delete') { const i = list.findIndex((x) => x.id === args.p_id); if (i >= 0) list.splice(i, 1); }
        box.plans = list;
        await save(db);
      }
      return [...list].sort((a, b) => Number(a.done) - Number(b.done) || (a.day ?? '9999').localeCompare(b.day ?? '9999'));
    }
    case 'gr_transfer_make':
      return db.couple ? { code: 'K7M2PQ9X', expires: new Date(Date.now() + 864e5).toISOString() } : { error: 'no_couple' };
    case 'gr_transfer_claim': {
      if (String(args.p_code).toUpperCase() !== 'K7M2PQ9X') return { error: 'not_found' };
      db.couple = { code: 'demo42', startedOn: '2024-03-09', status: 'namorando', premium: false, paired: true, partnerName: 'Ana', myName: 'Bruno', iStarted: true, createdDay: today() };
      await save(db);
      return state(db);
    }
    case 'gr_comeback':
      // Demo: ?comeback in the URL shows the win-back offer.
      if (!args.p_claim) return { offer: !!db.couple?.paired && typeof window !== 'undefined' && window.location.search.includes('comeback') };
      return state(db);
    case 'gr_unpair':
    case 'gr_delete_me':
      await save({ couple: null, answers: [] });
      return { couple: null };
    default:
      return null;
  }
}

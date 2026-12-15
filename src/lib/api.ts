import { DEMO, demo } from './demo';
import { ensureUser, supabase } from './supabase';

export type CoupleStatus = 'namorando' | 'noivos' | 'casados' | 'distancia';

export type State = {
  me?: { name: string; spicy?: boolean };
  couple: null | {
    code: string;
    startedOn: string | null;
    status: CoupleStatus | null;
    premium: boolean;
    paired: boolean;
    partnerName: string | null;
    iStarted: boolean;
    createdDay: string;
    starterName?: string | null;
    /** True only once BOTH said yes to Modo Picante (a lone yes stays secret). */
    partnerSpicy?: boolean;
    /** Last day the partner answered (null if never). */
    partnerLast?: string | null;
    /** Welcome gifts left (0 once used or expired). */
    gifts?: number;
    giftsUntil?: string | null;
    giftsGiven?: boolean;
    /** "door:key" pairs already opened for this couple. */
    unlocks?: string[];
  };
  today?: {
    day: string;
    q: number;
    mine: string | null;
    myReaction: string | null;
    partnerAnswered: boolean;
    /** Only filled once you have answered: the whole point of the app. */
    partner: string | null;
    partnerReaction: string | null;
  };
  streak?: number;
  /** Yesterday was missed: the streak that a rescue would bring back. */
  rescue?: { day: string; streak: number } | null;
  daysTogether?: number;
};

export type HistoryDay = { day: string; q: number; mine: string; my_reaction: string | null; partner: string | null; partner_reaction: string | null };
export type Peek = { name: string; hint?: string | null; full: boolean; answered: boolean } | null;
export type ApiError = { error: 'not_found' | 'full' | 'already_paired' | 'same_phone' | 'no_partner' | 'length' | 'no_couple' | 'network' | 'no_gifts' };

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (DEMO) return demo(fn, args) as Promise<T>;
  await ensureUser();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export const getState = () => rpc<State>('gr_state');
export const createCouple = (p: { name: string; partner: string; startedOn: string | null; status: CoupleStatus | null; ref: string | null }) =>
  rpc<State>('gr_create', { p_name: p.name, p_partner: p.partner, p_started_on: p.startedOn, p_status: p.status, p_tz: tz(), p_ref: p.ref });
export const joinCouple = (code: string, name: string) => rpc<State | ApiError>('gr_join', { p_code: code, p_name: name });
export const peek = (code: string) => rpc<Peek>('gr_peek', { p_code: code });
export const answer = (text: string) => rpc<State | ApiError>('gr_answer', { p_text: text });
export const react = (emoji: string) => rpc<State>('gr_react', { p_emoji: emoji });
export const history = () => rpc<HistoryDay[]>('gr_history');
export const tapPremium = (plan: string) => rpc<State>('gr_premium', { p_plan: plan });
export const welcomeGifts = () => rpc<State>('gr_welcome_gifts');
export const unlock = (door: string, key: string, via: 'gift' | 'buy') => rpc<State | ApiError>('gr_unlock', { p_door: door, p_key: key, p_via: via });
export const setSpicy = (on: boolean) => rpc<State>('gr_spicy', { p_on: on });
export type Photos = { me: string | null; partner: string | null };
export const photos = () => rpc<Photos>('gr_photos');
export const setPhoto = (dataUrl: string | null) => rpc<Photos>('gr_set_photo', { p_photo: dataUrl });
export const setStarted = (iso: string | null) => rpc<State>('gr_set_started', { p_started_on: iso });
export const unpair = () => rpc<State>('gr_unpair');
/** Card das respostas: my yes for posting a day's two answers; both must say yes. */
export type ShareStatus = { me: boolean; partner: boolean };
export const shareStatus = (day: string, on?: boolean) => rpc<ShareStatus>('gr_share', { p_day: day, p_on: on ?? null });
/** Planos a dois. */
export type Plan = { id: string; title: string; day: string | null; done: boolean; mine: boolean };
export const plans = () => rpc<Plan[]>('gr_plans_list');
export const planAdd = (title: string, day: string | null) => rpc<Plan[]>('gr_plan', { p_action: 'add', p_id: null, p_title: title, p_day: day });
export const planToggle = (id: string) => rpc<Plan[]>('gr_plan', { p_action: 'toggle', p_id: id, p_title: null, p_day: null });
export const planDelete = (id: string) => rpc<Plan[]>('gr_plan', { p_action: 'delete', p_id: id, p_title: null, p_day: null });
/** "Trocar de celular": a one-time code (24h) for my seat or my partner's. */
export const switchMake = (who: 'me' | 'partner') => rpc<{ code: string; expires: string } | ApiError>('gr_transfer_make', { p_who: who });
export const switchClaim = (code: string) => rpc<State | ApiError>('gr_transfer_claim', { p_code: code });
/** Win-back: { offer } after 3+ quiet days; claim opens tonight's Modo Picante for free. */
export const comebackCheck = () => rpc<{ offer: boolean }>('gr_comeback', { p_claim: false });
export const comebackClaim = () => rpc<State>('gr_comeback', { p_claim: true });
export const deleteMe = async () => {
  await rpc('gr_delete_me');
  if (!DEMO) await supabase.auth.signOut().catch(() => {});
};

export const isError = (x: unknown): x is ApiError => !!x && typeof x === 'object' && 'error' in x;

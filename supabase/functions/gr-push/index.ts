// POST /functions/v1/gr-push: Grudados web push, the stand-in for home-screen widgets.
// User calls (session JWT):
//   { action: 'key' }                         -> { key } VAPID public key
//   { action: 'subscribe', subscription, platform }
//   { action: 'unsubscribe', endpoint }
//   { action: 'nudge', kind: 'answered' | 'poke' | 'thinking' | 'spicy' | 'ask', door?, key? }
//     The server decides who gets what: always the other member of the caller's couple
//     ('ask' goes to whoever started the couple). Each nudge is sent once a day; pokes at most 3.
// Cron (header x-cron-key): { action: 'run' } hourly; 20h local reminder for whoever hasn't answered yet.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
const SITE = 'https://grudados.vercel.app';

async function config(key: string): Promise<string | null> {
  const { data } = await supabase.from('push_config').select('value').eq('key', key).maybeSingle();
  return data?.value ?? null;
}

let keys: { publicKey: string; privateKey: string } | null = null;
async function vapid() {
  if (keys) return keys;
  const pub = await config('vapid_public');
  const priv = await config('vapid_private');
  if (!pub || !priv) throw new Error('no vapid keys');
  keys = { publicKey: pub, privateKey: priv };
  webpush.setVapidDetails(SITE, pub, priv);
  return keys;
}

function localDay(tz: string, at = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
    .formatToParts(at).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

type Msg = { title: string; body: string; url: string; tag: string };

async function send(userId: string, msg: Msg) {
  await vapid();
  const { data: subs } = await supabase.from('gr_push_subs').select('*').eq('user_id', userId);
  let ok = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ ...msg, badge: 1 }), { TTL: 12 * 3600 });
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await supabase.from('gr_push_subs').delete().eq('endpoint', s.endpoint);
      else await supabase.from('gr_push_subs').update({ failures: (s.failures ?? 0) + 1 }).eq('endpoint', s.endpoint);
    }
  }
  return ok;
}

/** Sends once per (couple, recipient, kind, day), or up to `cap` times. */
async function sendOnce(coupleId: string, to: string, kind: string, day: string, msg: Msg, cap = 1) {
  const { count } = await supabase.from('gr_push_log').select('id', { count: 'exact', head: true })
    .eq('couple_id', coupleId).eq('to_user', to).eq('kind', kind).eq('day', day);
  if ((count ?? 0) >= cap) return 0;
  await supabase.from('gr_push_log').insert({ couple_id: coupleId, to_user: to, kind, day });
  return send(to, msg);
}

async function myCouple(userId: string) {
  const { data: m } = await supabase.from('gr_members').select('couple_id').eq('user_id', userId);
  const ids = (m ?? []).map((x) => x.couple_id);
  if (!ids.length) return null;
  const { data: c } = await supabase.from('gr_couples').select('*').in('id', ids).is('ended_at', null).order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!c) return null;
  const { data: members } = await supabase.from('gr_members').select('user_id, name').eq('couple_id', c.id);
  return { c, members: members ?? [] };
}

async function nudge(userId: string, body: { kind?: string; door?: string; key?: string }) {
  const mc = await myCouple(userId);
  if (!mc) return { sent: 0 };
  const { c, members } = mc;
  const me = members.find((x) => x.user_id === userId);
  const other = members.find((x) => x.user_id !== userId);
  if (!me || !other) return { sent: 0 };
  const day = localDay(c.tz).date;
  const name = me.name || 'Seu amor';
  const answers = async () => {
    const { data } = await supabase.from('gr_answers').select('user_id').eq('couple_id', c.id).eq('day', day);
    return new Set((data ?? []).map((a) => a.user_id));
  };
  switch (body.kind) {
    case 'answered': {
      const done = await answers();
      if (!done.has(userId)) return { sent: 0 };
      if (done.has(other.user_id)) {
        return { sent: await sendOnce(c.id, other.user_id, 'reveal', day, { title: 'Grudados 💛', body: `As respostas de hoje abriram. Vem ver o que ${name} respondeu.`, url: '/', tag: 'today' }) };
      }
      return { sent: await sendOnce(c.id, other.user_id, 'answered', day, { title: 'Grudados 👀', body: `${name} respondeu a pergunta de hoje. Responde pra ver a resposta.`, url: '/', tag: 'today' }) };
    }
    case 'poke':
      return { sent: await sendOnce(c.id, other.user_id, 'poke', day, { title: 'Grudados 👉', body: `${name} te cutucou. A pergunta de hoje tá esperando você.`, url: '/', tag: 'poke' }, 3) };
    case 'thinking':
      // "Pensando em você": the one-tap bid. Up to 5 a day so it stays special.
      return { sent: await sendOnce(c.id, other.user_id, 'thinking', day, { title: name, body: `${name} tá pensando em você agora.`, url: '/?from=thinking', tag: 'thinking' }, 5) };
    case 'spicy': {
      // Secret opt-in: only announced once BOTH said yes, so nobody's yes is ever left hanging.
      const { data: ms } = await supabase.from('gr_members').select('spicy_ok').eq('couple_id', c.id);
      if (!ms || ms.length < 2 || !ms.every((m: { spicy_ok: boolean | null }) => m.spicy_ok)) return { sent: 0 };
      return { sent: await sendOnce(c.id, other.user_id, 'spicy', day, { title: 'Grudados 🔥', body: `Vocês dois toparam o Modo Picante. Abriu.`, url: '/porta?door=spicy', tag: 'spicy' }) };
    }
    case 'ask': {
      if (c.created_by === userId) return { sent: 0 };
      const door = /^[a-z]{3,12}$/.test(body.door ?? '') ? body.door! : 'deeper';
      const key = /^[0-9a-z-]{1,12}$/.test(body.key ?? '') ? body.key! : '';
      const lines: Record<string, string> = {
        spicy: `${name} quer abrir o Modo Picante com você hoje 🔥`,
        deeper: `${name} quer ir mais fundo na pergunta de hoje 🌊`,
        recap: `${name} quer ver a retrospectiva do mês de vocês 🎉`,
        milestone: `${name} quer comemorar o marco de vocês 🏆`,
        rescue: `${name} quer salvar a sequência de vocês 🧯`,
        deck: `${name} quer liberar o modo encontro hoje 🕯️`,
      };
      return { sent: await sendOnce(c.id, c.created_by, `ask-${door}`, day, { title: 'Grudados 💌', body: lines[door] ?? lines.deeper, url: `/?door=${door}${key ? `&key=${key}` : ''}`, tag: 'ask' }) };
    }
  }
  return { sent: 0 };
}

/** 20h local: a reminder for each member who hasn't answered today (teasing if the partner has). */
async function run() {
  const { data: couples } = await supabase.from('gr_couples').select('id, tz').is('ended_at', null);
  let sent = 0;
  for (const c of couples ?? []) {
    const { date, hour } = localDay(c.tz);
    if (hour !== 20 && hour !== 21) continue;
    const { data: members } = await supabase.from('gr_members').select('user_id, name, spicy_ok').eq('couple_id', c.id);
    if ((members ?? []).length < 2) continue;
    if (hour === 21) {
      // Friday night: one Brasa card is free. Only for couples where both said yes to Modo Picante.
      const friday = new Date(`${date}T12:00:00Z`).getUTCDay() === 5;
      if (friday && members!.every((m) => m.spicy_ok)) {
        for (const m of members!) {
          sent += await sendOnce(c.id, m.user_id, 'friday', date, { title: 'Grudados', body: 'Sexta à noite: uma pergunta da Brasa liberada de graça pra vocês.', url: '/porta?door=spicy', tag: 'friday' });
        }
      }
      continue;
    }
    // Win-back: on the 3rd quiet day, a spicy night on the house (claimed on the home screen).
    const { data: last } = await supabase.from('gr_answers').select('day').eq('couple_id', c.id).order('day', { ascending: false }).limit(1).maybeSingle();
    const quiet = last ? Math.round((Date.parse(date) - Date.parse(last.day)) / 86400000) : 0;
    if (quiet === 3) {
      for (const m of members!) {
        const other = members!.find((x) => x.user_id !== m.user_id);
        sent += await sendOnce(c.id, m.user_id, 'comeback', date, { title: 'Grudados', body: `Saudade de vocês dois. Hoje tem uma noite no Modo Picante por nossa conta, ${other?.name ? `pra você e ${other.name}` : 'pra vocês'}.`, url: '/', tag: 'comeback' });
      }
      continue;
    }
    const { data: ans } = await supabase.from('gr_answers').select('user_id').eq('couple_id', c.id).eq('day', date);
    const done = new Set((ans ?? []).map((a) => a.user_id));
    for (const m of members ?? []) {
      if (done.has(m.user_id)) continue;
      const other = members!.find((x) => x.user_id !== m.user_id);
      const msg = other && done.has(other.user_id)
        ? { title: 'Grudados 🔒', body: `${other.name} já respondeu hoje. Falta você pra abrir as duas respostas.`, url: '/', tag: 'today' }
        : { title: 'Grudados 💛', body: 'A pergunta de hoje tá esperando vocês dois.', url: '/', tag: 'today' };
      sent += await sendOnce(c.id, m.user_id, 'evening', date, msg);
    }
  }
  return { sent };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === 'run') {
      const expected = await config('cron_key');
      if (!expected || req.headers.get('x-cron-key') !== expected) return json({ error: 'forbidden' }, 403);
      return json(await run());
    }
    const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: u } = await supabase.auth.getUser(token);
    const userId = u?.user?.id;
    if (!userId) return json({ error: 'auth' }, 401);

    if (body.action === 'key') return json({ key: (await vapid()).publicKey });
    if (body.action === 'subscribe') {
      const s = body.subscription;
      if (!s?.endpoint || !s?.keys?.p256dh || !s?.keys?.auth) return json({ error: 'bad_subscription' }, 400);
      await supabase.from('gr_push_subs').upsert({ endpoint: s.endpoint, user_id: userId, p256dh: s.keys.p256dh, auth: s.keys.auth, platform: String(body.platform ?? '').slice(0, 12), failures: 0 }, { onConflict: 'endpoint' });
      return json({ ok: true });
    }
    if (body.action === 'unsubscribe') {
      await supabase.from('gr_push_subs').delete().eq('endpoint', String(body.endpoint ?? '')).eq('user_id', userId);
      return json({ ok: true });
    }
    if (body.action === 'nudge') return json(await nudge(userId, body));
    return json({ error: 'unknown_action' }, 400);
  } catch (e) {
    return json({ error: String(e).slice(0, 200) }, 500);
  }
});

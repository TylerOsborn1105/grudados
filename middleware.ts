// Vercel Routing Middleware: personal link previews for invites. Only link-preview crawlers
// (WhatsApp, Instagram/Facebook, iMessage, Telegram...) get this page; people get the app as usual.
import { next } from '@vercel/functions';

export const config = { matcher: '/' };

const BOTS = /WhatsApp|facebookexternalhit|Facebot|Twitterbot|TelegramBot|Slackbot|Discordbot|LinkedInBot|Pinterest|SkypeUriPreview|Applebot/i;
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://invkjicmutebwigjfffv.supabase.co';
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function inviter(code: string): Promise<string | null> {
  if (!SUPABASE_KEY) return null;
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/gr_invite_preview`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_code: code }),
      signal: AbortSignal.timeout(1500),
    });
    if (!r.ok) return null;
    const name = await r.json();
    return typeof name === 'string' && name.trim() ? name.trim().slice(0, 24) : null;
  } catch {
    return null;
  }
}

export default async function middleware(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('j');
  if (!code || !/^[a-z0-9]{6}$/i.test(code) || !BOTS.test(request.headers.get('user-agent') ?? '')) return next();
  const name = await inviter(code.toLowerCase());
  if (!name) return next();
  const title = esc(`${name} te chamou pro Grudados`);
  const desc = esc(`Uma pergunta por dia pra vocês dois. A resposta de ${name} só aparece quando você responde a sua.`);
  const img = `${url.origin}/og.jpg`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${title}</title>
<meta name="robots" content="noindex">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="Grudados">
<meta property="og:url" content="${esc(url.href)}"><meta property="og:title" content="${title}"><meta property="og:description" content="${desc}">
<meta property="og:image" content="${img}"><meta property="og:image:secure_url" content="${img}"><meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:description" content="${desc}">
</head><body>${title}</body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
}

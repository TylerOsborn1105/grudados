# Grudados (prototype)

Uma pergunta por dia para o casal. A resposta do seu amor só aparece quando você responde a sua.

Proof-of-concept web app for Brazil, built from the Juninho/Dona Cida template (Expo SDK 58, Expo Router, React Native Web).
Plan and decisions: Couples app build sketch, https://claude.ai/artifact/FavoHoefZuFDCzdxbCDbQo

## What's in it
- Onboarding: 18+, names, "desde quando", status, days-together reveal, then the paywall (Candle-style placement).
- Partner link `/?j=CODE`: the partner sees who invited them and that an answer is waiting, joins with name + 18+, no paywall.
- Daily question (`src/content/questions.ts`, 60 so far): answers are hidden until both reply (enforced in SQL), reactions,
  shared streak, days-together counter and mesversário countdown.
- WhatsApp "cutucar" and invite: `wa.me` links the person sends themselves (no WhatsApp Business API).
- Modo encontro: 2 date-night decks, 3 free cards each, then the paywall.
- Paywall is a **fake door** for the closed test: real prices (yearly R$59,90 with 3-day trial, monthly R$14,90, Pix year R$59,90,
  "só hoje à noite" R$4,90, one-time offer R$39,90). A tap records `buy_tap` and gives the couple Premium; nothing is charged.
- No web push yet; the app re-checks when reopened and every 20 s while waiting.

## Backend
Prototype runs inside **Juninho's Supabase project** (`invkjicmutebwigjfffv`), all objects prefixed `gr_`
(migration `supabase/migrations/20261214000000_grudados.sql`, applied Dec 14 2026). Clients only call `gr_*` RPCs;
tables have RLS on and no read policies. Anonymous auth. Events go to `gr_events`, so Juninho's reports are untouched.
Read the test with `select * from gr_test_report;` (service role).

## Run
- `npm ci`, then `npx expo start --web`. With no `EXPO_PUBLIC_SUPABASE_URL` the app runs in **demo mode** (in-browser fake partner).
- Deploy: Vercel, build `npx expo export --platform web`, output `dist`, env `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
- Before pushing: `npx tsc --noEmit` and `npx expo lint`.

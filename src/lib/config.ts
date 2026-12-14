// Public client config, set per deployment (Vercel env). The publishable key is safe to ship (Row Level Security).
// Prototype: Grudados runs inside Juninho's Supabase project (gr_* objects only). Without these, the app runs in demo mode.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

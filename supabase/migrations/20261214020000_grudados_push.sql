-- Grudados web push (Dec 14 2026): the stand-in for home-screen widgets until there's a native app.
-- Reuses the project's VAPID keys in push_config (server-only); subscriptions are Grudados' own.
create table if not exists gr_push_subs (
  endpoint text primary key,
  user_id uuid not null,
  p256dh text not null,
  auth text not null,
  platform text,
  failures int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists gr_push_subs_user on gr_push_subs(user_id);
alter table gr_push_subs enable row level security;

-- What was sent, so each nudge goes out once (and pokes are capped).
create table if not exists gr_push_log (
  id bigint generated always as identity primary key,
  couple_id uuid not null,
  to_user uuid not null,
  kind text not null,
  day date not null,
  created_at timestamptz not null default now()
);
create index if not exists gr_push_log_k on gr_push_log(couple_id, to_user, kind, day);
alter table gr_push_log enable row level security;

-- Evening reminder, hourly at :12; the function sends to people whose local time is 20h and who haven't answered.
select cron.schedule('gr-push-hourly', '12 * * * *', $$
  select net.http_post(
    url := 'https://invkjicmutebwigjfffv.supabase.co/functions/v1/gr-push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select value from public.push_config where key = 'cron_key')),
    body := '{"action":"run"}'::jsonb,
    timeout_milliseconds := 55000
  );
$$);

create or replace function gr_delete_me() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  delete from gr_answers where user_id = me;
  delete from gr_unlocks where user_id = me;
  delete from gr_push_subs where user_id = me;
  delete from gr_members where user_id = me;
  delete from gr_couples c where not exists (select 1 from gr_members m where m.couple_id = c.id);
  delete from gr_events where user_id = me;
  return jsonb_build_object('ok', true);
end $$;

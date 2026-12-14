-- Grudados prototype. Lives in Juninho's Supabase project for the proof of concept (Tyler, Dec 14 2026),
-- so every object is prefixed gr_ and touches nothing of Juninho's. Moves to its own project if the test passes.
-- Clients never read tables directly: every read and write goes through the gr_* functions below,
-- which is how a partner's answer stays hidden until you have answered too.

create table if not exists gr_couples (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  started_on date,                 -- "desde quando vocês estão juntos"
  status text,                     -- namorando | noivos | casados | distancia
  partner_hint text,               -- the partner's name as typed by whoever started, until they join
  tz text not null default 'America/Sao_Paulo',
  created_by uuid not null,
  creator_code text,               -- first-touch ?c= of the person who started the couple
  premium_plan text,               -- prototype: the plan tapped on the paywall (no real charge)
  premium_at timestamptz,
  created_at timestamptz not null default now(),
  ended_at timestamptz
);

create table if not exists gr_members (
  couple_id uuid not null references gr_couples(id) on delete cascade,
  user_id uuid not null,
  name text not null,
  joined_at timestamptz not null default now(),
  primary key (couple_id, user_id)
);
create index if not exists gr_members_user on gr_members(user_id);

create table if not exists gr_answers (
  couple_id uuid not null references gr_couples(id) on delete cascade,
  day date not null,
  q int not null,
  user_id uuid not null,
  body text not null,
  reaction text,                   -- my reaction to my partner's answer that day
  created_at timestamptz not null default now(),
  primary key (couple_id, day, user_id)
);

create table if not exists gr_events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid(),
  couple_id uuid,
  name text not null,
  props jsonb not null default '{}',
  ref text,
  created_at timestamptz not null default now()
);

alter table gr_couples enable row level security;
alter table gr_members enable row level security;
alter table gr_answers enable row level security;
alter table gr_events enable row level security;
drop policy if exists gr_events_insert_own on gr_events;
create policy gr_events_insert_own on gr_events for insert to authenticated with check (user_id = auth.uid());

-- ---------- helpers ----------

create or replace function gr_my_couple() returns gr_couples
language sql stable security definer set search_path = public as $$
  select c.* from gr_couples c join gr_members m on m.couple_id = c.id
  where m.user_id = auth.uid() and c.ended_at is null
  order by c.created_at desc limit 1;
$$;

create or replace function gr_today(c gr_couples) returns date
language sql stable as $$ select (now() at time zone c.tz)::date $$;

-- Index into the client's DAILY list: days since the couple started on Grudados.
create or replace function gr_qindex(c gr_couples, d date) returns int
language sql stable as $$ select greatest(0, d - (c.created_at at time zone c.tz)::date) $$;

create or replace function gr_streak(c gr_couples) returns int
language plpgsql stable security definer set search_path = public as $$
declare d date := gr_today(c); n int := 0;
begin
  -- Today counts once both answered; until then the streak runs to yesterday.
  if (select count(*) from gr_answers where couple_id = c.id and day = d) < 2 then d := d - 1; end if;
  while (select count(*) from gr_answers where couple_id = c.id and day = d) = 2 loop
    n := n + 1; d := d - 1;
  end loop;
  return n;
end $$;

-- ---------- the API ----------

create or replace function gr_state() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid(); c gr_couples; d date; mine gr_answers; theirs gr_answers; partner gr_members; my gr_members;
begin
  if me is null then raise exception 'auth'; end if;
  c := gr_my_couple();
  if c.id is null then return jsonb_build_object('couple', null); end if;
  d := gr_today(c);
  select * into my from gr_members where couple_id = c.id and user_id = me;
  select * into partner from gr_members where couple_id = c.id and user_id <> me limit 1;
  select * into mine from gr_answers where couple_id = c.id and day = d and user_id = me;
  select * into theirs from gr_answers where couple_id = c.id and day = d and user_id <> me;
  return jsonb_build_object(
    'me', jsonb_build_object('name', my.name),
    'couple', jsonb_build_object(
      'code', c.code, 'startedOn', c.started_on, 'status', c.status, 'premium', c.premium_at is not null,
      'paired', partner.user_id is not null, 'partnerName', coalesce(partner.name, c.partner_hint), 'iStarted', c.created_by = me,
      'createdDay', (c.created_at at time zone c.tz)::date),
    'today', jsonb_build_object(
      'day', d, 'q', gr_qindex(c, d),
      'mine', mine.body, 'myReaction', mine.reaction,
      'partnerAnswered', theirs.user_id is not null,
      -- The rule of the app: you only see their answer once yours is in.
      'partner', case when mine.user_id is not null then theirs.body end,
      'partnerReaction', case when mine.user_id is not null then theirs.reaction end),
    'streak', gr_streak(c),
    'daysTogether', (select count(*) from (select day from gr_answers where couple_id = c.id group by day having count(*) = 2) x));
end $$;

create or replace function gr_new_code() returns text
language plpgsql volatile as $$
declare alphabet text := 'abcdefghjkmnpqrstuvwxyz23456789'; s text; i int;
begin
  loop
    s := '';
    for i in 1..6 loop s := s || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); end loop;
    exit when not exists (select 1 from gr_couples where code = s);
  end loop;
  return s;
end $$;

create or replace function gr_create(p_name text, p_partner text, p_started_on date, p_status text, p_tz text, p_ref text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples; tz text;
begin
  if me is null then raise exception 'auth'; end if;
  c := gr_my_couple();
  if c.id is not null then return gr_state(); end if;
  tz := case when p_tz is not null and exists (select 1 from pg_timezone_names where name = p_tz) then p_tz else 'America/Sao_Paulo' end;
  insert into gr_couples (code, partner_hint, started_on, status, tz, created_by, creator_code)
  values (gr_new_code(), left(btrim(coalesce(p_partner, '')), 24), case when p_started_on <= current_date then p_started_on end,
          case when p_status in ('namorando','noivos','casados','distancia') then p_status end, tz, me,
          case when p_ref ~ '^[a-z0-9_-]{2,30}$' then p_ref end)
  returning * into c;
  insert into gr_members (couple_id, user_id, name) values (c.id, me, left(btrim(coalesce(p_name, '')), 24));
  insert into gr_events (user_id, couple_id, name, props, ref)
  values (me, c.id, 'couple_created', jsonb_build_object('partner', left(coalesce(p_partner, ''), 24)), c.creator_code);
  return gr_state();
end $$;

-- Joining from the partner's link. Returns {error} or the state.
create or replace function gr_join(p_code text, p_name text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples; mine gr_couples; n int;
begin
  if me is null then raise exception 'auth'; end if;
  select * into c from gr_couples where code = lower(btrim(p_code)) and ended_at is null;
  if c.id is null then return jsonb_build_object('error', 'not_found'); end if;
  if exists (select 1 from gr_members where couple_id = c.id and user_id = me) then return gr_state(); end if;
  if (select count(*) from gr_members where couple_id = c.id) >= 2 then return jsonb_build_object('error', 'full'); end if;
  mine := gr_my_couple();
  if mine.id is not null then
    -- They had started a couple of their own before tapping the link: drop it if nobody else is in it.
    select count(*) into n from gr_members where couple_id = mine.id;
    if n > 1 then return jsonb_build_object('error', 'already_paired'); end if;
    delete from gr_couples where id = mine.id;
  end if;
  insert into gr_members (couple_id, user_id, name) values (c.id, me, left(btrim(coalesce(p_name, '')), 24));
  insert into gr_events (user_id, couple_id, name) values (me, c.id, 'partner_joined');
  return gr_state();
end $$;

-- Who invited you, for the join screen (name only; never the answer text).
create or replace function gr_peek(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', m.name, 'full', (select count(*) from gr_members where couple_id = c.id) >= 2,
    'answered', exists (select 1 from gr_answers a where a.couple_id = c.id and a.day = gr_today(c)))
  from gr_couples c join gr_members m on m.couple_id = c.id and m.user_id = c.created_by
  where c.code = lower(btrim(p_code)) and c.ended_at is null;
$$;

create or replace function gr_answer(p_text text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples; d date; t text := btrim(coalesce(p_text, ''));
begin
  if me is null then raise exception 'auth'; end if;
  if length(t) = 0 or length(t) > 1000 then return jsonb_build_object('error', 'length'); end if;
  c := gr_my_couple();
  if c.id is null then return jsonb_build_object('error', 'no_couple'); end if;
  d := gr_today(c);
  -- Editable until the partner has answered and seen it.
  if exists (select 1 from gr_answers where couple_id = c.id and day = d and user_id <> me)
     and exists (select 1 from gr_answers where couple_id = c.id and day = d and user_id = me) then
    return gr_state();
  end if;
  insert into gr_answers (couple_id, day, q, user_id, body) values (c.id, d, gr_qindex(c, d), me, t)
  on conflict (couple_id, day, user_id) do update set body = excluded.body;
  insert into gr_events (user_id, couple_id, name, props) values (me, c.id, 'answered', jsonb_build_object('day', d));
  return gr_state();
end $$;

create or replace function gr_react(p_emoji text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  update gr_answers set reaction = left(p_emoji, 8) where couple_id = c.id and day = gr_today(c) and user_id = me;
  return gr_state();
end $$;

create or replace function gr_history() returns jsonb
language sql stable security definer set search_path = public as $$
  with c as (select * from gr_my_couple())
  select coalesce(jsonb_agg(x order by x.day desc), '[]'::jsonb) from (
    select a.day, a.q, a.body as mine, a.reaction as my_reaction, b.body as partner, b.reaction as partner_reaction
    from c join gr_answers a on a.couple_id = c.id and a.user_id = auth.uid()
    left join gr_answers b on b.couple_id = c.id and b.day = a.day and b.user_id <> auth.uid()
    order by a.day desc limit 120
  ) x;
$$;

-- Prototype paywall ("fake door"): records the tap and gives the couple Premium for the test. No charge.
create or replace function gr_premium(p_plan text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  insert into gr_events (user_id, couple_id, name, props, ref) values (me, c.id, 'buy_tap', jsonb_build_object('plan', p_plan), c.creator_code);
  update gr_couples set premium_plan = coalesce(premium_plan, left(p_plan, 30)), premium_at = coalesce(premium_at, now()) where id = c.id;
  return gr_state();
end $$;

create or replace function gr_unpair() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare c gr_couples;
begin
  c := gr_my_couple();
  if c.id is not null then
    update gr_couples set ended_at = now() where id = c.id;
    insert into gr_events (user_id, couple_id, name) values (auth.uid(), c.id, 'unpaired');
  end if;
  return jsonb_build_object('couple', null);
end $$;

-- "Apagar meus dados": removes my answers and membership; a couple left empty goes too.
create or replace function gr_delete_me() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  delete from gr_answers where user_id = me;
  delete from gr_members where user_id = me;
  delete from gr_couples c where not exists (select 1 from gr_members m where m.couple_id = c.id);
  delete from gr_events where user_id = me;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function gr_my_couple(), gr_streak(gr_couples), gr_new_code() from public, anon, authenticated;
revoke all on function gr_state(), gr_create(text, text, date, text, text, text), gr_join(text, text), gr_peek(text),
  gr_answer(text), gr_react(text), gr_history(), gr_premium(text), gr_unpair(), gr_delete_me() from public, anon;
grant execute on function gr_state(), gr_create(text, text, date, text, text, text), gr_join(text, text), gr_peek(text),
  gr_answer(text), gr_react(text), gr_history(), gr_premium(text), gr_unpair(), gr_delete_me() to authenticated;

-- Test read-out (service role / SQL editor only): the numbers the proof of concept is judged on.
create or replace view gr_test_report with (security_invoker = true) as
select c.code, c.created_at::date as started, c.creator_code,
  (select count(*) from gr_members m where m.couple_id = c.id) = 2 as paired,
  (select count(*) from (select day from gr_answers a where a.couple_id = c.id group by day having count(*) = 2) x) as days_both,
  (select max(day) from gr_answers a where a.couple_id = c.id) as last_answer,
  c.premium_plan as tapped_plan,
  (select count(*) from gr_events e join gr_members m on m.user_id = e.user_id where m.couple_id = c.id and e.name = 'paywall_view') as paywall_views
from gr_couples c where c.ended_at is null order by c.created_at;
revoke all on gr_test_report from anon, authenticated;

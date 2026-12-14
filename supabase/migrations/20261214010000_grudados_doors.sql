-- Grudados prototype, part 2 (Dec 14 2026): the paid "doors" around the free daily ritual.
-- Still a fake door: a buy tap logs the choice and unlocks, nothing is charged.
--   gifts: 3 welcome gifts for 7 days, given once when the onboarding wall is closed
--   unlocks: one door (spicy night, go deeper, recap, milestone, streak rescue, deck night) for one key (day / month / milestone)
--   spicy_ok: both partners must switch spicy mode on

alter table gr_couples add column if not exists gifts_left int not null default 0;
alter table gr_couples add column if not exists gifts_until timestamptz;
alter table gr_couples add column if not exists gifts_given boolean not null default false;
alter table gr_members add column if not exists spicy_ok boolean not null default false;

create table if not exists gr_unlocks (
  couple_id uuid not null references gr_couples(id) on delete cascade,
  door text not null,
  key text not null,
  via text not null,              -- gift | buy
  user_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (couple_id, door, key)
);
alter table gr_unlocks enable row level security;

-- A day counts for the streak when both answered, or when it was rescued.
create or replace function gr_day_done(c gr_couples, d date) returns boolean
language sql stable security definer set search_path = public as $$
  select (select count(*) from gr_answers where couple_id = c.id and day = d) = 2
      or exists (select 1 from gr_unlocks where couple_id = c.id and door = 'rescue' and key = d::text);
$$;

create or replace function gr_streak_from(c gr_couples, d0 date) returns int
language plpgsql stable security definer set search_path = public as $$
declare d date := d0; n int := 0;
begin
  while gr_day_done(c, d) loop n := n + 1; d := d - 1; end loop;
  return n;
end $$;

create or replace function gr_streak(c gr_couples) returns int
language plpgsql stable security definer set search_path = public as $$
declare d date := gr_today(c);
begin
  if not gr_day_done(c, d) then d := d - 1; end if;
  return gr_streak_from(c, d);
end $$;

create or replace function gr_state() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := auth.uid(); c gr_couples; d date; mine gr_answers; theirs gr_answers; partner gr_members; my gr_members;
  starter text; lost int := 0;
begin
  if me is null then raise exception 'auth'; end if;
  c := gr_my_couple();
  if c.id is null then return jsonb_build_object('couple', null); end if;
  d := gr_today(c);
  select * into my from gr_members where couple_id = c.id and user_id = me;
  select * into partner from gr_members where couple_id = c.id and user_id <> me limit 1;
  select * into mine from gr_answers where couple_id = c.id and day = d and user_id = me;
  select * into theirs from gr_answers where couple_id = c.id and day = d and user_id <> me;
  select name into starter from gr_members where couple_id = c.id and user_id = c.created_by;
  -- Streak rescue: yesterday was missed and the run before it was 2+ days.
  if partner.user_id is not null and not gr_day_done(c, d - 1) then lost := gr_streak_from(c, d - 2); end if;
  return jsonb_build_object(
    'me', jsonb_build_object('name', my.name, 'spicy', my.spicy_ok),
    'couple', jsonb_build_object(
      'code', c.code, 'startedOn', c.started_on, 'status', c.status, 'premium', c.premium_at is not null,
      'paired', partner.user_id is not null, 'partnerName', coalesce(partner.name, c.partner_hint), 'iStarted', c.created_by = me,
      'starterName', starter, 'partnerSpicy', coalesce(partner.spicy_ok, false),
      'createdDay', (c.created_at at time zone c.tz)::date,
      'gifts', case when c.gifts_left > 0 and c.gifts_until > now() then c.gifts_left else 0 end,
      'giftsUntil', c.gifts_until, 'giftsGiven', c.gifts_given,
      'unlocks', (select coalesce(jsonb_agg(u.door || ':' || u.key), '[]'::jsonb) from gr_unlocks u where u.couple_id = c.id)),
    'today', jsonb_build_object(
      'day', d, 'q', gr_qindex(c, d),
      'mine', mine.body, 'myReaction', mine.reaction,
      'partnerAnswered', theirs.user_id is not null,
      -- The rule of the app: you only see their answer once yours is in.
      'partner', case when mine.user_id is not null then theirs.body end,
      'partnerReaction', case when mine.user_id is not null then theirs.reaction end),
    'streak', gr_streak(c),
    'rescue', case when lost >= 2 then jsonb_build_object('day', d - 1, 'streak', lost) end,
    'daysTogether', (select count(*) from (select day from gr_answers where couple_id = c.id group by day having count(*) = 2) x));
end $$;

-- Closing the onboarding wall: 3 gifts for 7 days, once per couple.
create or replace function gr_welcome_gifts() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  if not c.gifts_given then
    update gr_couples set gifts_left = 3, gifts_until = now() + interval '7 days', gifts_given = true where id = c.id;
    insert into gr_events (user_id, couple_id, name, ref) values (me, c.id, 'gifts_given', c.creator_code);
  end if;
  return gr_state();
end $$;

-- Opening a door with a gift or a (fake) R$4,90 buy.
create or replace function gr_unlock(p_door text, p_key text, p_via text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  if p_door not in ('spicy', 'deeper', 'recap', 'milestone', 'rescue', 'deck') or p_via not in ('gift', 'buy')
     or p_key !~ '^[0-9a-z-]{1,12}$' then
    return jsonb_build_object('error', 'length');
  end if;
  if exists (select 1 from gr_unlocks where couple_id = c.id and door = p_door and key = p_key) then return gr_state(); end if;
  if p_via = 'gift' then
    if c.gifts_left < 1 or c.gifts_until < now() then return jsonb_build_object('error', 'no_gifts'); end if;
    update gr_couples set gifts_left = gifts_left - 1 where id = c.id;
  end if;
  insert into gr_unlocks (couple_id, door, key, via, user_id) values (c.id, p_door, p_key, p_via, me);
  insert into gr_events (user_id, couple_id, name, props, ref)
  values (me, c.id, case when p_via = 'gift' then 'gift_used' else 'buy_tap' end,
          jsonb_build_object('door', p_door, 'key', p_key, 'plan', 'single_' || p_door), c.creator_code);
  return gr_state();
end $$;

create or replace function gr_spicy(p_on boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  update gr_members set spicy_ok = coalesce(p_on, false) where couple_id = c.id and user_id = me;
  insert into gr_events (user_id, couple_id, name, props) values (me, c.id, 'spicy_opt', jsonb_build_object('on', p_on));
  return gr_state();
end $$;

-- Deleting my data also drops unlocks I made (the couple's other rows go with the couple).
create or replace function gr_delete_me() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  delete from gr_answers where user_id = me;
  delete from gr_unlocks where user_id = me;
  delete from gr_members where user_id = me;
  delete from gr_couples c where not exists (select 1 from gr_members m where m.couple_id = c.id);
  delete from gr_events where user_id = me;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function gr_day_done(gr_couples, date), gr_streak_from(gr_couples, date), gr_streak(gr_couples) from public, anon, authenticated;
revoke all on function gr_welcome_gifts(), gr_unlock(text, text, text), gr_spicy(boolean) from public, anon;
grant execute on function gr_welcome_gifts(), gr_unlock(text, text, text), gr_spicy(boolean) to authenticated;

-- Test read-out: retention plus taps per door.
drop view if exists gr_test_report;
create view gr_test_report with (security_invoker = true) as
select c.code, c.created_at::date as started, c.creator_code,
  (select count(*) from gr_members m where m.couple_id = c.id) = 2 as paired,
  (select count(*) from (select day from gr_answers a where a.couple_id = c.id group by day having count(*) = 2) x) as days_both,
  (select max(day) from gr_answers a where a.couple_id = c.id) as last_answer,
  (select bool_and(spicy_ok) and count(*) = 2 from gr_members m where m.couple_id = c.id) as spicy_both,
  c.premium_plan as tapped_plan,
  case when c.gifts_given then 3 - c.gifts_left end as gifts_used,
  (select jsonb_object_agg(k, n) from (
     select coalesce(e.props->>'door', e.props->>'plan', e.props->>'from') as k, count(*) as n
     from gr_events e join gr_members m on m.user_id = e.user_id
     where m.couple_id = c.id and e.name in ('buy_tap', 'door_tap', 'gift_used', 'partner_ask')
     group by 1) t) as taps,
  (select count(*) from gr_events e join gr_members m on m.user_id = e.user_id where m.couple_id = c.id and e.name = 'paywall_view') as paywall_views
from gr_couples c where c.ended_at is null order by c.created_at;
revoke all on gr_test_report from anon, authenticated;

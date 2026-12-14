-- Gifts: 2 at the start, the 3rd when the partner joins (pairing is what keeps couples).
-- New fake-door buys: 'night' (Noite completa, R$9,90: Picante + decks + Ir mais fundo tonight) and 'year' (Retrospectiva, R$9,90).
alter table gr_couples add column if not exists pair_bonus boolean not null default false;

create or replace function gr_welcome_gifts() returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples; paired boolean;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  if not c.gifts_given then
    paired := (select count(*) from gr_members where couple_id = c.id) >= 2;
    update gr_couples set gifts_left = case when paired then 3 else 2 end, gifts_until = now() + interval '7 days',
      gifts_given = true, pair_bonus = paired where id = c.id;
    insert into gr_events (user_id, couple_id, name, ref) values (me, c.id, 'gifts_given', c.creator_code);
  end if;
  return gr_state();
end $$;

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
    select count(*) into n from gr_members where couple_id = mine.id;
    if n > 1 then return jsonb_build_object('error', 'already_paired'); end if;
    delete from gr_couples where id = mine.id;
  end if;
  insert into gr_members (couple_id, user_id, name) values (c.id, me, left(btrim(coalesce(p_name, '')), 24));
  insert into gr_events (user_id, couple_id, name) values (me, c.id, 'partner_joined');
  -- The pairing gift: one more welcome gift, once, while the gifts are still valid.
  if c.gifts_given and not c.pair_bonus then
    update gr_couples set gifts_left = gifts_left + 1, pair_bonus = true,
      gifts_until = greatest(gifts_until, now() + interval '2 days') where id = c.id;
    insert into gr_events (user_id, couple_id, name) values (me, c.id, 'pair_gift');
  end if;
  return gr_state();
end $$;

create or replace function gr_unlock(p_door text, p_key text, p_via text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  if p_door not in ('spicy', 'deeper', 'recap', 'milestone', 'rescue', 'deck', 'night', 'year') or p_via not in ('gift', 'buy')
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

-- 1) "Trocar de celular": accounts are anonymous, so a new phone is a new user. Either member makes a
--    one-time code for their own seat ('me') or for their partner's ('partner', for a lost phone);
--    the new phone claims it and takes over that seat: membership, answers, unlocks.
create table if not exists gr_transfers (
  code text primary key,
  couple_id uuid not null references gr_couples(id) on delete cascade,
  seat uuid not null,
  made_by uuid not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table gr_transfers enable row level security;

create or replace function gr_transfer_make(p_who text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples; v_seat uuid; s text; i int;
  alphabet text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  if p_who = 'me' then v_seat := me;
  elsif p_who = 'partner' then select user_id into v_seat from gr_members where couple_id = c.id and user_id <> me limit 1;
  else return jsonb_build_object('error', 'length'); end if;
  if v_seat is null then return jsonb_build_object('error', 'no_partner'); end if;
  delete from gr_transfers where couple_id = c.id and seat = v_seat and used_at is null;
  loop
    s := '';
    for i in 1..8 loop s := s || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1); end loop;
    exit when not exists (select 1 from gr_transfers where code = s);
  end loop;
  insert into gr_transfers (code, couple_id, seat, made_by, expires_at) values (s, c.id, v_seat, me, now() + interval '24 hours');
  insert into gr_events (user_id, couple_id, name, props) values (me, c.id, 'switch_code', jsonb_build_object('who', p_who));
  return jsonb_build_object('code', s, 'expires', now() + interval '24 hours');
end $$;

create or replace function gr_transfer_claim(p_code text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); t gr_transfers; mine gr_couples; n int;
begin
  if me is null then raise exception 'auth'; end if;
  select * into t from gr_transfers where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if t.code is null or t.used_at is not null or t.expires_at < now()
     or exists (select 1 from gr_couples where id = t.couple_id and ended_at is not null) then
    return jsonb_build_object('error', 'not_found');
  end if;
  if t.seat = me then return gr_state(); end if;
  if exists (select 1 from gr_members where couple_id = t.couple_id and user_id = me) then return jsonb_build_object('error', 'same_phone'); end if;
  mine := gr_my_couple();
  if mine.id is not null then
    select count(*) into n from gr_members where couple_id = mine.id;
    if n > 1 then return jsonb_build_object('error', 'already_paired'); end if;
    delete from gr_couples where id = mine.id;
  end if;
  update gr_members set user_id = me where couple_id = t.couple_id and user_id = t.seat;
  update gr_answers set user_id = me where couple_id = t.couple_id and user_id = t.seat;
  update gr_unlocks set user_id = me where couple_id = t.couple_id and user_id = t.seat;
  update gr_couples set created_by = me where id = t.couple_id and created_by = t.seat;
  update gr_transfers set used_at = now() where code = t.code;
  insert into gr_events (user_id, couple_id, name) values (me, t.couple_id, 'phone_switched');
  return gr_state();
end $$;

-- 2) Win-back: a paired couple quiet for 3+ days gets a free spicy night, once every 30 days.
create or replace function gr_comeback(p_claim boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples; last_day date; d date; offer boolean;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('offer', false); end if;
  d := gr_today(c);
  select max(day) into last_day from gr_answers where couple_id = c.id;
  offer := (select count(*) from gr_members where couple_id = c.id) >= 2
    and coalesce(last_day, (c.created_at at time zone c.tz)::date) <= d - 3
    and not exists (select 1 from gr_unlocks where couple_id = c.id and via = 'comeback' and created_at > now() - interval '30 days');
  if not p_claim then return jsonb_build_object('offer', offer); end if;
  if not offer then return gr_state(); end if;
  insert into gr_unlocks (couple_id, door, key, via, user_id) values (c.id, 'spicy', d::text, 'comeback', me) on conflict do nothing;
  insert into gr_events (user_id, couple_id, name) values (me, c.id, 'comeback_claimed');
  return gr_state();
end $$;

-- 3) Personal link preview ("Bruno te chamou"): only the inviter's first name, for anyone with the code.
create or replace function gr_invite_preview(p_code text) returns text
language sql stable security definer set search_path = public as $$
  select m.name from gr_couples c join gr_members m on m.couple_id = c.id and m.user_id = c.created_by
  where c.code = lower(btrim(p_code)) and c.ended_at is null;
$$;

revoke all on function gr_transfer_make(text), gr_transfer_claim(text), gr_comeback(boolean), gr_invite_preview(text) from public, anon;
grant execute on function gr_transfer_make(text), gr_transfer_claim(text), gr_comeback(boolean) to authenticated;
grant execute on function gr_invite_preview(text) to anon, authenticated;

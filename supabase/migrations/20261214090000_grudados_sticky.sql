-- Stickiness pass (Tyler, Dec 14): Nossa história needs the whole past (history up to ~13 months),
-- the answers card needs both partners' consent per day, and Planos a dois is a shared list with dates.

create or replace function gr_history() returns jsonb
language sql stable security definer set search_path = public as $$
  with c as (select * from gr_my_couple())
  select coalesce(jsonb_agg(x order by x.day desc), '[]'::jsonb) from (
    select a.day, a.q, a.body as mine, a.reaction as my_reaction, b.body as partner, b.reaction as partner_reaction
    from c join gr_answers a on a.couple_id = c.id and a.user_id = auth.uid()
    left join gr_answers b on b.couple_id = c.id and b.day = a.day and b.user_id <> auth.uid()
    order by a.day desc limit 400
  ) x;
$$;

-- "Card das respostas": a day's two answers become a shareable image only when both said yes.
alter table gr_answers add column if not exists share_ok boolean not null default false;

create or replace function gr_share(p_day date, p_on boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  if p_day is not null and p_on is not null then
    update gr_answers set share_ok = p_on where couple_id = c.id and day = p_day and user_id = me;
    if p_on then insert into gr_events (user_id, couple_id, name, props) values (me, c.id, 'share_ok', jsonb_build_object('day', p_day)); end if;
  end if;
  return jsonb_build_object(
    'me', coalesce((select share_ok from gr_answers where couple_id = c.id and day = p_day and user_id = me), false),
    'partner', coalesce((select share_ok from gr_answers where couple_id = c.id and day = p_day and user_id <> me), false));
end $$;

-- "Planos a dois": the couple's shared list of plans; one with a date becomes the countdown.
create table if not exists gr_plans (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references gr_couples(id) on delete cascade,
  title text not null,
  on_day date,
  done boolean not null default false,
  created_by uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists gr_plans_couple on gr_plans(couple_id);
alter table gr_plans enable row level security;

create or replace function gr_plans_list() returns jsonb
language sql stable security definer set search_path = public as $$
  with c as (select * from gr_my_couple())
  select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'day', p.on_day, 'done', p.done, 'mine', p.created_by = auth.uid())
    order by p.done, p.on_day nulls last, p.created_at), '[]'::jsonb)
  from c join gr_plans p on p.couple_id = c.id;
$$;

create or replace function gr_plan(p_action text, p_id uuid, p_title text, p_day date) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples; t text := left(btrim(coalesce(p_title, '')), 80);
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  if p_action = 'add' then
    if length(t) = 0 or (select count(*) from gr_plans where couple_id = c.id) >= 100 then return jsonb_build_object('error', 'length'); end if;
    insert into gr_plans (couple_id, title, on_day, created_by) values (c.id, t, p_day, me);
    insert into gr_events (user_id, couple_id, name, props) values (me, c.id, 'plan_add', jsonb_build_object('dated', p_day is not null));
  elsif p_action = 'toggle' then
    update gr_plans set done = not done where id = p_id and couple_id = c.id;
  elsif p_action = 'delete' then
    delete from gr_plans where id = p_id and couple_id = c.id;
  end if;
  return gr_plans_list();
end $$;

revoke all on function gr_share(date, boolean), gr_plans_list(), gr_plan(text, uuid, text, date) from public, anon;
grant execute on function gr_share(date, boolean), gr_plans_list(), gr_plan(text, uuid, text, date) to authenticated;

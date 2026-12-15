-- Secret mutual opt-in for Modo Picante: a partner's yes is only visible once both said yes.
-- Also exposes partnerLast (last day the partner answered) so the app can hold back buy prompts
-- while the partner is quiet.
create or replace function public.gr_state()
 returns jsonb
 language plpgsql
 stable security definer
 set search_path to 'public'
as $function$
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
  if partner.user_id is not null and not gr_day_done(c, d - 1) then lost := gr_streak_from(c, d - 2); end if;
  return jsonb_build_object(
    'me', jsonb_build_object('name', my.name, 'spicy', my.spicy_ok),
    'couple', jsonb_build_object(
      'code', c.code, 'startedOn', c.started_on, 'status', c.status, 'premium', c.premium_at is not null,
      'paired', partner.user_id is not null, 'partnerName', coalesce(partner.name, c.partner_hint), 'iStarted', c.created_by = me,
      'starterName', starter,
      'partnerSpicy', coalesce(partner.spicy_ok, false) and coalesce(my.spicy_ok, false),
      'partnerLast', (select max(a.day) from gr_answers a where a.couple_id = c.id and a.user_id = partner.user_id),
      'createdDay', (c.created_at at time zone c.tz)::date,
      'gifts', case when c.gifts_left > 0 and c.gifts_until > now() then c.gifts_left else 0 end,
      'giftsUntil', c.gifts_until, 'giftsGiven', c.gifts_given,
      'unlocks', (select coalesce(jsonb_agg(u.door || ':' || u.key), '[]'::jsonb) from gr_unlocks u where u.couple_id = c.id)),
    'today', jsonb_build_object(
      'day', d, 'q', gr_qindex(c, d),
      'mine', mine.body, 'myReaction', mine.reaction,
      'partnerAnswered', theirs.user_id is not null,
      'partner', case when mine.user_id is not null then theirs.body end,
      'partnerReaction', case when mine.user_id is not null then theirs.reaction end),
    'streak', gr_streak(c),
    'rescue', case when lost >= 2 then jsonb_build_object('day', d - 1, 'streak', lost) end,
    'daysTogether', (select count(*) from (select day from gr_answers where couple_id = c.id group by day having count(*) = 2) x));
end $function$;

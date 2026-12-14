-- Either partner can fix "desde quando" (a typo shows as 40 years together). Past dates only, from 1950.
create or replace function gr_set_started(p_started_on date) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  update gr_couples set started_on = case when p_started_on between date '1950-01-01' and current_date then p_started_on end where id = c.id;
  insert into gr_events (user_id, couple_id, name, props) values (me, c.id, 'started_on_set', jsonb_build_object('set', p_started_on is not null));
  return gr_state();
end $$;
revoke all on function gr_set_started(date) from public, anon;
grant execute on function gr_set_started(date) to authenticated;

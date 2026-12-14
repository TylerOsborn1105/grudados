-- Partner photos: a small JPEG data URL (~10 KB, resized on the phone), seen only inside the couple.
alter table gr_members add column if not exists photo text check (photo is null or (length(photo) < 60000 and photo like 'data:image/jpeg;base64,%'));

create or replace function gr_set_photo(p_photo text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('error', 'no_couple'); end if;
  if p_photo is not null and (length(p_photo) >= 60000 or p_photo not like 'data:image/jpeg;base64,%') then
    return jsonb_build_object('error', 'bad_photo');
  end if;
  update gr_members set photo = p_photo where couple_id = c.id and user_id = me;
  insert into gr_events (user_id, couple_id, name, props) values (me, c.id, 'photo_set', jsonb_build_object('set', p_photo is not null));
  return gr_photos();
end $$;

create or replace function gr_photos() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); c gr_couples;
begin
  c := gr_my_couple();
  if c.id is null or me is null then return jsonb_build_object('me', null, 'partner', null); end if;
  return jsonb_build_object(
    'me', (select photo from gr_members where couple_id = c.id and user_id = me),
    'partner', (select photo from gr_members where couple_id = c.id and user_id <> me limit 1));
end $$;

revoke all on function gr_set_photo(text), gr_photos() from public, anon;
grant execute on function gr_set_photo(text), gr_photos() to authenticated;

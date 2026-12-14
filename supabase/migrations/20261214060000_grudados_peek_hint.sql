-- The partner's landing pre-fills the name the inviter typed for them, so joining is one tap.
create or replace function gr_peek(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', m.name, 'hint', c.partner_hint, 'full', (select count(*) from gr_members where couple_id = c.id) >= 2,
    'answered', exists (select 1 from gr_answers a where a.couple_id = c.id and a.day = gr_today(c)))
  from gr_couples c join gr_members m on m.couple_id = c.id and m.user_id = c.created_by
  where c.code = lower(btrim(p_code)) and c.ended_at is null;
$$;

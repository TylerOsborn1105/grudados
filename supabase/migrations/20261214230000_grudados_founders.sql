-- Criadores Fundadores (Tyler approved 2026-12-14). Founder table, add_founder() and founder_slots live in the
-- juninho repo migration 20261214230000_creator_founders.sql (same Supabase project), with app = 'grudados'.
-- Grudados founders earn 30% for 24 months (not 12) from the couple's first touch. gr_creator_stats reads
-- window_ends, so it follows automatically. New last column: founder.

create or replace view gr_couple_attribution with (security_invoker = true) as
with touches as (
  select c.id as couple_id, c.creator_code as creator, c.created_at as touched_at, 'starter'::text as via
  from gr_couples c where c.creator_code is not null
  union all
  select m.couple_id, e.ref, min(e.created_at), case when m.user_id = c.created_by then 'starter' else 'partner' end
  from gr_members m join gr_couples c on c.id = m.couple_id join gr_events e on e.user_id = m.user_id
  where e.ref is not null and e.ref <> 'partner'
  group by m.couple_id, e.ref, m.user_id, c.created_by
)
select distinct on (t.couple_id) t.couple_id, c.code, t.creator, t.via, t.touched_at,
  t.touched_at + case when f.code is not null then interval '24 months' else interval '12 months' end as window_ends,
  exists (select 1 from gr_members m join report_exclusions x on x.user_id = m.user_id where m.couple_id = t.couple_id) as excluded,
  (f.code is not null) as founder
from touches t join gr_couples c on c.id = t.couple_id
left join public.creator_founders f on f.app = 'grudados' and f.code = t.creator
order by t.couple_id, t.touched_at;

revoke all on gr_couple_attribution from anon, authenticated;

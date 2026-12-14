-- Grudados creator program (Tyler, Dec 14 2026): same deal as Dona Cida, 30% of net (after Stripe fees and
-- refunds) for 12 months from first visit, first-touch ?c= links. Attribution is per COUPLE: whichever
-- partner arrived first via a creator link credits that creator for both partners' purchases.
-- Prototype: purchases are fake-door taps, so money columns are list-price estimates until real billing.
-- Test/QA/bot accounts in report_exclusions are left out. Service role only.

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
  t.touched_at + interval '12 months' as window_ends,
  exists (select 1 from gr_members m join report_exclusions x on x.user_id = m.user_id where m.couple_id = t.couple_id) as excluded
from touches t join gr_couples c on c.id = t.couple_id
order by t.couple_id, t.touched_at;

create or replace view gr_creator_stats with (security_invoker = true) as
with buys as (
  select a.creator, a.couple_id, e.props->>'plan' as plan,
    case e.props->>'plan'
      when 'anual' then 59.90 when 'oferta' then 39.90 when 'mensal' then 14.90 when 'pix_ano' then 59.90
      when 'presente_ano' then 59.90 when 'vitalicio' then 99.90 when 'single_night' then 9.90 when 'single_year' then 9.90
      else case when e.props->>'plan' like 'single_%' then 4.90 else 0 end
    end::numeric as list_brl
  from gr_couple_attribution a
  join gr_members m on m.couple_id = a.couple_id
  join gr_events e on e.user_id = m.user_id and e.name = 'buy_tap'
  where not a.excluded and e.created_at between a.touched_at and a.window_ends
)
select a.creator,
  count(distinct a.couple_id) as couples,
  count(distinct a.couple_id) filter (where (select count(*) from gr_members m where m.couple_id = a.couple_id) = 2) as paired,
  count(distinct a.couple_id) filter (where a.via = 'partner') as via_partner,
  (select count(*) from buys b where b.creator = a.creator) as buy_taps,
  (select count(distinct b.couple_id) from buys b where b.creator = a.creator) as paying_couples,
  coalesce((select sum(b.list_brl) from buys b where b.creator = a.creator), 0) as gross_brl_est,
  -- card fee ~5.2% + R$1,15 per sale (seen in Dona Cida's ledger); refunds unknown until real billing
  coalesce((select sum(b.list_brl * 0.948 - 1.15) from buys b where b.creator = a.creator and b.list_brl > 0), 0) as net_brl_est,
  round(coalesce((select sum(b.list_brl * 0.948 - 1.15) from buys b where b.creator = a.creator and b.list_brl > 0), 0) * 0.30, 2) as creator_cut_brl_est
from gr_couple_attribution a
where not a.excluded
group by a.creator
order by couples desc;

revoke all on gr_couple_attribution, gr_creator_stats from anon, authenticated;

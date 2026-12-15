-- Peer comparison: where the caller's best score sits among players of the same sport, gender and age band.
-- Returns only counts per 10-point bucket (no names, no rows). Needs 5+ players in the group, else ok=false.
create or replace function public.peer_compare(p_sport int)
returns table (ok boolean, total int, mine numeric, below_pct int, buckets int[])
language plpgsql security definer set search_path = '' as $$
declare
  me record; v_band text; v_mine numeric; v_total int; v_below int; v_buckets int[];
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select age, gender into me from public.profiles where id = auth.uid();
  if me.age is null or me.gender is null then return query select false, 0, null::numeric, 0, null::int[]; return; end if;
  v_band := case when me.age < 14 then 'u14' when me.age < 18 then '14-17' else '18+' end;

  select max(score) into v_mine from public.submissions
   where player_id = auth.uid() and sport_id = p_sport and status = 'scored';
  if v_mine is null then return query select false, 0, null::numeric, 0, null::int[]; return; end if;

  with best as (
    select distinct on (s.player_id) s.player_id, s.score
      from public.submissions s join public.profiles p on p.id = s.player_id
     where s.sport_id = p_sport and s.status = 'scored' and p.gender = me.gender and p.age is not null
       and (case when p.age < 14 then 'u14' when p.age < 18 then '14-17' else '18+' end) = v_band
     order by s.player_id, s.score desc
  )
  select count(*)::int,
         count(*) filter (where score < v_mine)::int,
         array(select count(b.player_id)::int from generate_series(0, 9) g
                left join best b on least(floor(b.score / 10)::int, 9) = g group by g order by g)
    into v_total, v_below, v_buckets from best;

  if v_total < 5 then return query select false, v_total, v_mine, 0, null::int[]; return; end if;
  return query select true, v_total, v_mine, round(100.0 * v_below / v_total)::int, v_buckets;
end $$;
revoke all on function public.peer_compare(int) from public, anon;
grant execute on function public.peer_compare(int) to authenticated;

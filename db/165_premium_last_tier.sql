-- 165_premium_last_tier.sql
-- Season pass: the premium track's last tier (50) gives a guaranteed Divine Soul
-- Fragment, like the free track's. It gave the First Soul badge, which was
-- removed from the game with the other secret badges (2026-12-19).
-- 163's claim_season_tier with only that branch changed. Safe to run again.

create or replace function claim_season_tier(p_tier int, p_premium boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_xp int; v_start int; v_premium boolean; v_cf int[]; v_cp int[]; v_tier int; v_kind text;
begin
  if v_user is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  if p_tier < 1 or p_tier > 50 then return jsonb_build_object('ok', false, 'reason', 'tier'); end if;
  select coalesce(xp, 0) into v_xp from account_economy where user_id = v_user;
  insert into account_season (user_id, start_xp) values (v_user, v_xp) on conflict (user_id) do nothing;
  select start_xp, premium, claimed_free, claimed_premium
    into v_start, v_premium, v_cf, v_cp
  from account_season where user_id = v_user for update;

  v_tier := vv_season_tier(v_xp, v_start);
  if p_tier > v_tier then return jsonb_build_object('ok', false, 'reason', 'locked'); end if;
  if p_premium and not v_premium then return jsonb_build_object('ok', false, 'reason', 'no_premium'); end if;
  if (p_premium and p_tier = any(v_cp)) or (not p_premium and p_tier = any(v_cf)) then
    return jsonb_build_object('ok', false, 'reason', 'claimed');
  end if;

  if p_tier = 50 then
    -- (165) The last tier, on both tracks: a fragment guaranteed to open as Divine.
    update account_economy
      set unopened_shards = unopened_shards + 1,
          guaranteed_divine_shards = guaranteed_divine_shards + 1
    where user_id = v_user;
    v_kind := 'divine_fragment';
  else
    -- (163) premium tier 1 falls in here too: (1 - 1) % 3 = a Soul Fragment.
    v_kind := (array['fragment','lp','mano'])[((p_tier - 1) % 3) + 1];
    if v_kind = 'fragment' then
      update account_economy set unopened_shards = unopened_shards + 1 where user_id = v_user;
    elsif v_kind = 'lp' then
      update account_economy set life_experience = life_experience + 100 where user_id = v_user;
    else
      update account_economy set mano = mano + 10 where user_id = v_user;
    end if;
  end if;

  if p_premium then
    update account_season set claimed_premium = array_append(claimed_premium, p_tier) where user_id = v_user;
  else
    update account_season set claimed_free = array_append(claimed_free, p_tier) where user_id = v_user;
  end if;

  return jsonb_build_object('ok', true, 'kind', v_kind);
end; $$;
grant execute on function claim_season_tier(int, boolean) to authenticated;

-- Anyone who already claimed the badge gets the fragment instead. The key is
-- removed in the same statement, so running this again gives nothing twice.
-- (Players can write their own keys, so the claim itself is checked too.)
with had as (
  delete from user_achievements a using account_season s
  where a.key = 'pass_s1_premium' and s.user_id = a.user_id
    and 50 = any(s.claimed_premium)
  returning a.user_id
)
update account_economy e
  set unopened_shards = e.unopened_shards + 1,
      guaranteed_divine_shards = e.guaranteed_divine_shards + 1
from had where e.user_id = had.user_id;

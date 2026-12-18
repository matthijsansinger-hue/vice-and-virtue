-- 163_banner_ornaments.sql (2026-12-18)
--
-- Name banner + avatar card rework: two independent cosmetics.
--   * Banner colour  = profiles.banner_color (unchanged: the five level tiers,
--     Earthen 10 / Verdant 20 / Primal 30 / Noble 40 / Divine 50).
--   * Ornamentation  = profiles.banner_ornament (NEW): one of the five rank
--     tiers, unlocked by the HIGHEST rank tier the player ever reached.
-- Both apply to the name banner AND the avatar card; there's one pick of each.
--
-- * account_ranked.peak_tier_index / peak_division (NEW) = HighestAchievedRank.
--   A trigger keeps them at the best rank ever held (tier first, then
--   division: 1 is best). Demotions and resets never lower them. Only set once
--   the player has played a ranked game (games > 0): the starting Earthen III
--   of someone who never played ranked isn't an achievement. Backfilled from
--   the current rank of everyone who has played ranked; there is no older rank
--   history in the database, so nothing earlier is made up.
-- * set_banner_ornament(tier | null): equips an ornament tier at or below the
--   player's peak tier (server-checked).
-- * set_cosmetic_color: banner only accepts the five level tiers (level-checked,
--   as before); the name slot is retired (clearing still works).
-- * Retired: custom name colours, the Mano shop colours, the Pioneer banner and
--   name colour (Pioneer Pack), the Spirit banner and First Souls name colour
--   (season pass). Equipped ones are reset to the default; the
--   account_color_unlocks rows stay as the purchase records (the 'pioneer' row
--   still marks Pioneer Pack ownership). buy_color now refuses. The season
--   pass's premium tier 1 gives a Soul Fragment instead of the Spirit cosmetics.
-- * A guard on profiles: players can still update their own row (character,
--   featured badges), but banner_color / banner_ornament / name_color only
--   change through the server functions above.
--
-- Run after 162. Safe to re-run.

begin;

-- ---------------------------------------------------------------------------
-- Highest achieved rank

alter table account_ranked add column if not exists peak_tier_index integer;
alter table account_ranked add column if not exists peak_division integer;

create or replace function vv_track_peak_rank()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'UPDATE' then
    -- Never lower a peak (keep the old one even if an update tries to).
    new.peak_tier_index := old.peak_tier_index;
    new.peak_division := old.peak_division;
  end if;
  if coalesce(new.games, 0) > 0
     and (new.peak_tier_index is null
          or new.tier_index > new.peak_tier_index
          or (new.tier_index = new.peak_tier_index and new.division < new.peak_division)) then
    new.peak_tier_index := new.tier_index;
    new.peak_division := new.division;
  end if;
  return new;
end;
$$;

drop trigger if exists vv_track_peak_rank_trg on account_ranked;
create trigger vv_track_peak_rank_trg
  before insert or update on account_ranked
  for each row execute function vv_track_peak_rank();

-- Backfill: the current rank of everyone who has played ranked (the trigger
-- above does the comparison, so a re-run never lowers anything).
update account_ranked set games = games where games > 0;

-- ---------------------------------------------------------------------------
-- The equipped ornament

alter table profiles add column if not exists banner_ornament text;

-- Retired cosmetics back to the default; valid level colours stay.
update profiles set name_color = null where name_color is not null;
update profiles set banner_color = null
 where banner_color is not null
   and banner_color not in ('earthen','verdant','primal','noble','divine');
update profiles set banner_ornament = null
 where banner_ornament is not null
   and banner_ornament not in ('earthen','verdant','primal','noble','divine');

-- Players may update their own profile row, but not these three columns:
-- those only change through the SECURITY DEFINER functions (which run as the
-- table owner, so the guard lets them through).
create or replace function vv_guard_profile_cosmetics()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('anon', 'authenticated') then
    new.banner_color := old.banner_color;
    new.banner_ornament := old.banner_ornament;
    new.name_color := old.name_color;
  end if;
  return new;
end;
$$;
drop trigger if exists vv_guard_profile_cosmetics_trg on profiles;
create trigger vv_guard_profile_cosmetics_trg
  before update on profiles
  for each row execute function vv_guard_profile_cosmetics();

create or replace function set_banner_ornament(p_tier text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_idx int;
  v_peak int;
begin
  if v_user is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  if p_tier is null then
    update profiles set banner_ornament = null where id = v_user;
    return jsonb_build_object('ok', true);
  end if;
  v_idx := array_position(array['earthen','verdant','primal','noble','divine'], p_tier) - 1;
  if v_idx is null then return jsonb_build_object('ok', false, 'reason', 'tier'); end if;
  select peak_tier_index into v_peak from account_ranked where user_id = v_user;
  if v_peak is null or v_idx > v_peak then
    return jsonb_build_object('ok', false, 'reason', 'locked', 'peak', v_peak, 'needed', v_idx);
  end if;
  update profiles set banner_ornament = p_tier where id = v_user;
  return jsonb_build_object('ok', true);
end;
$$;
revoke all on function set_banner_ornament(text) from public;
grant execute on function set_banner_ornament(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Banner colour: the five level tiers only. Name colours are retired.

create or replace function set_cosmetic_color(p_kind text, p_tier text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_level int;
  v_needed int;
  c_tiers text[] := array['earthen','verdant','primal','noble','divine'];
begin
  if v_user is null then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  if p_kind not in ('name', 'banner') then return jsonb_build_object('ok', false, 'reason', 'kind'); end if;

  if p_tier is null then
    if p_kind = 'name' then update profiles set name_color = null where id = v_user;
    else update profiles set banner_color = null where id = v_user; end if;
    return jsonb_build_object('ok', true);
  end if;

  if p_kind = 'name' then
    return jsonb_build_object('ok', false, 'reason', 'retired');
  end if;
  if not (p_tier = any(c_tiers)) then
    return jsonb_build_object('ok', false, 'reason', 'tier');
  end if;
  select vv_level_from_xp(coalesce(xp, 0)) into v_level
  from account_economy where user_id = v_user;
  v_level := coalesce(v_level, 1);
  v_needed := case p_tier when 'earthen' then 10 when 'verdant' then 20 when 'primal' then 30
                          when 'noble' then 40 when 'divine' then 50 end;
  if v_level < v_needed then
    return jsonb_build_object('ok', false, 'reason', 'locked', 'level', v_level, 'needed', v_needed);
  end if;
  update profiles set banner_color = p_tier where id = v_user;
  return jsonb_build_object('ok', true);
end; $$;
grant execute on function set_cosmetic_color(text, text) to authenticated;

-- The Mano colour shop is closed (purchase records stay).
create or replace function buy_color(p_color text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  return jsonb_build_object('ok', false, 'reason', 'retired');
end; $$;
grant execute on function buy_color(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Season pass: premium tier 1 gives a Soul Fragment instead of the retired
-- Spirit banner + First Souls name colour. (087's function, that branch only.)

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

  if p_premium and p_tier = 50 then
    insert into user_achievements (user_id, key) values (v_user, 'pass_s1_premium') on conflict do nothing;
    v_kind := 'badge';
  elsif (not p_premium) and p_tier = 50 then
    -- Free tier 50: a fragment guaranteed to open as Divine.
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

commit;

-- 164_placement_games.sql (2026-12-18)
--
-- Five placement games before a player gets a rank.
--   Wins in the five:  5 = Primal 3   4 = Verdant 1   3 = Verdant 3
--                      2 = Earthen 1  1 = Earthen 2   0 = Earthen 3
-- The rank starts at 0 points; from the sixth game on the point rules are the
-- old ones (win +20, loss -15, 2.5 per player of difference).
--
-- * "In placement" = account_ranked.games < 5; no new column. The wins column
--   counts the wins. Ranked games played before this migration count: on
--   2026-12-18 six accounts had played one, nobody more. Until the fifth game
--   the stored tier / division / points mean nothing (the app hides them).
-- * The highest rank ever (what unlocks ornaments) is only tracked from the
--   fifth game on. A peak that was already recorded stays.
-- * It ends with a test: five games with 0 to 5 wins, and one after them, through
--   the real function on an account that never played ranked. Every test game is
--   rolled back. If one gives the wrong rank, the whole migration stops and
--   nothing changes.
--
-- Run after 163. Safe to re-run.

begin;

-- The rank five placement games give, by how many of them were won.
create or replace function vv_placement_rank(p_wins integer, out tier_index integer, out division integer)
language sql
immutable
as $$
  select case when p_wins >= 5 then 2      -- Primal
              when p_wins >= 3 then 1      -- Verdant
              else 0 end,                  -- Earthen
         case when p_wins >= 5 then 3      -- 5 wins: Primal 3
              when p_wins = 4 then 1       -- 4 wins: Verdant 1
              when p_wins = 3 then 3       -- 3 wins: Verdant 3
              when p_wins = 2 then 1       -- 2 wins: Earthen 1
              when p_wins = 1 then 2       -- 1 win:  Earthen 2
              else 3 end;                  -- 0 wins: Earthen 3
$$;

-- A ranked game's result. Same calls and same point rules as before (051), but
-- the first five games only count (games, wins); the fifth gives the rank.
create or replace function apply_ranked_results(p_room_id uuid, p_results jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  rec jsonb;
  v_user uuid;
  v_won boolean;
  v_diff numeric;
  v_tier int;
  v_div int;
  v_pts numeric;
  v_games int;
  v_wins int;
  c_placement  constant int := 5;        -- also in vv_track_peak_rank + lib/ranked.ts
  c_win_base   constant numeric := 20;
  c_loss_base  constant numeric := 15;
  c_per_diff   constant numeric := 2.5;
  c_demote_pts constant numeric := 75;   -- landing points after a demotion
begin
  for rec in select * from jsonb_array_elements(p_results)
  loop
    v_user := (rec->>'u')::uuid;
    v_won  := coalesce((rec->>'won')::boolean, false);
    v_diff := greatest(0, coalesce((rec->>'diff')::numeric, 0));
    if v_user is null then continue; end if;

    -- Claim this game's ranked update once per (user, room).
    insert into account_ranked_rewards (user_id, room_id)
    values (v_user, p_room_id)
    on conflict do nothing;
    if not found then continue; end if;

    insert into account_ranked (user_id) values (v_user) on conflict (user_id) do nothing;
    select r.tier_index, r.division, r.points, r.games, r.wins
      into v_tier, v_div, v_pts, v_games, v_wins
      from account_ranked r where r.user_id = v_user for update;

    v_games := v_games + 1;
    v_wins  := v_wins + case when v_won then 1 else 0 end;

    if v_games < c_placement then
      null;                              -- still in placement: no rank yet
    elsif v_games = c_placement then
      select pr.tier_index, pr.division into v_tier, v_div
        from vv_placement_rank(v_wins) pr;
      v_pts := 0;
    elsif v_won then
      if v_pts >= 100 then
        -- promotion match won
        if v_div > 1 then
          v_div := v_div - 1; v_pts := 0;
        elsif v_tier < 4 then
          v_tier := v_tier + 1; v_div := 3; v_pts := 0;
        else
          v_pts := 100;                  -- already Divine 1 at 100: stay
        end if;
      else
        v_pts := least(100, v_pts + c_win_base + c_per_diff * v_diff);
      end if;
    else
      if v_pts <= 0 then
        -- demotion match lost
        if v_div < 3 then
          v_div := v_div + 1; v_pts := c_demote_pts;
        elsif v_tier > 0 then
          v_tier := v_tier - 1; v_div := 1; v_pts := c_demote_pts;
        else
          v_pts := 0;                    -- already Earthen 3 at 0: stay
        end if;
      else
        v_pts := greatest(0, v_pts - c_loss_base - c_per_diff * v_diff);
      end if;
    end if;

    update account_ranked set
      tier_index = v_tier,
      division = v_div,
      points = v_pts,
      games = v_games,
      wins = v_wins
    where user_id = v_user;
  end loop;
end;
$$;
grant execute on function apply_ranked_results(uuid, jsonb) to anon, authenticated;

-- The highest rank ever (163) only starts counting once there is a rank.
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
  if coalesce(new.games, 0) >= 5         -- the five placement games
     and (new.peak_tier_index is null
          or new.tier_index > new.peak_tier_index
          or (new.tier_index = new.peak_tier_index and new.division < new.peak_division)) then
    new.peak_tier_index := new.tier_index;
    new.peak_division := new.division;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- The test (changes nothing: each round ends by rolling itself back)

do $$
declare
  v_user uuid;
  r account_ranked%rowtype;
  v_tiers int[] := array[0, 0, 0, 1, 1, 2];   -- by wins: 0, 1, 2, 3, 4, 5
  v_divs  int[] := array[3, 2, 1, 3, 1, 3];
  v_wins int;
  v_game int;
begin
  select user_id into v_user from account_ranked
   where games = 0 and peak_tier_index is null limit 1;
  if v_user is null then
    raise notice 'placement test skipped: no account without ranked games';
    return;
  end if;

  for v_wins in 0..5 loop
    begin
      for v_game in 1..5 loop
        perform apply_ranked_results(gen_random_uuid(), jsonb_build_array(
          jsonb_build_object('u', v_user, 'won', v_game <= v_wins, 'diff', 2)));
        if v_game = 4 then
          select * into r from account_ranked where user_id = v_user;
          if r.games <> 4 or r.points <> 0 or r.peak_tier_index is not null then
            raise exception 'placement test: a rank was given before the fifth game (% wins)', v_wins;
          end if;
        end if;
      end loop;

      select * into r from account_ranked where user_id = v_user;
      if r.games <> 5 or r.wins <> v_wins or r.points <> 0
         or r.tier_index <> v_tiers[v_wins + 1] or r.division <> v_divs[v_wins + 1]
         or r.peak_tier_index is distinct from r.tier_index
         or r.peak_division is distinct from r.division then
        raise exception 'placement test: % wins gave tier %, division %', v_wins, r.tier_index, r.division;
      end if;

      -- The sixth game follows the normal rules: a win by 2 players = +25.
      perform apply_ranked_results(gen_random_uuid(), jsonb_build_array(
        jsonb_build_object('u', v_user, 'won', true, 'diff', 2)));
      select * into r from account_ranked where user_id = v_user;
      if r.points <> 25 or r.tier_index <> v_tiers[v_wins + 1] then
        raise exception 'placement test: the sixth game gave % points', r.points;
      end if;

      raise exception 'vv_test_ok';
    exception when others then
      if sqlerrm <> 'vv_test_ok' then raise; end if;
    end;
  end loop;
end;
$$;

commit;

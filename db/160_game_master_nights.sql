-- 160_game_master_nights.sql (2026-12-13)
--
-- The Game Master's win follows the number of players. Matthijs: "he wins when
-- the amount of nights has reached that is equal to the amount of players when
-- the game started". It was round 9 in every game (118).
--
-- Also: his win now ends the game properly (rooms.status = 'ended').
--
-- Independent of 159 (either order works). Safe to re-run.

begin;

-- The Game Master's win (migrations 118 + 160): as the night begins whose
-- number equals the number of players the game started with (9 players -> night
-- 9; it used to be night 9 in every game), he wins alone if he isn't dead.
-- Being in prison doesn't stop him. Nobody can be removed once a game has
-- started (the dead and the imprisoned keep their row), so the room's players
-- are exactly the ones who started. Called right after the day advances, for
-- both room types; does nothing without a Game Master.
create or replace function resolve_gm_endurance(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_day int; v_status text; v_players int;
begin
  if not vv_is_host(p_room_id) then raise exception 'not host' using errcode = '42501'; end if;

  select day, status into v_day, v_status from rooms where id = p_room_id;
  select count(*) into v_players from players where room_id = p_room_id;
  if v_status is distinct from 'in_game' or coalesce(v_day, 1) < v_players then
    return false;
  end if;
  if not exists (
    select 1 from players p join player_secrets s on s.player_id = p.id
    where p.room_id = p_room_id and s.role = 'game_master' and not p.dead
  ) then
    return false;
  end if;

  -- (160) status = 'ended', like every other ending: without it a private
  -- lobby's results screen got no roles and the game wasn't recorded.
  update rooms
     set winner = 'neutral', anomaly_win = 'gm_endurance',
         phase = 'soul_victory_intro', status = 'ended', phase_ends_at = null
   where id = p_room_id;
  update players set ready = false where room_id = p_room_id;
  return true;
end;
$$;
grant execute on function resolve_gm_endurance(uuid) to anon, authenticated;

commit;

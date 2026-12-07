-- 156_notices_greed_gm_rounds.sql (2026-12-07)
--
-- Three changes:
--
-- 1. PRIVATE NOTICES REACH PHONES AGAIN. Migration 056 added player_notices
--    and get_my_secrets returned them as `notices`; migrations 066 and 068
--    each re-shipped get_my_secrets without that field, and 098 kept 068's
--    body as get_my_secrets_impl. So since 066 every private notice has been
--    written and never shown: Greed's victim and thief, a Worshipper/Seeker
--    revealing themselves, a bomb landing in your hands, Fanaticism's
--    detonation, Wrath consuming a follower, the caster's conversion result
--    (which is also what plays Love/Wrath's success animation). The client
--    already reads `notices` (PlayerNotices, AbilityOutcomeWatcher). This is
--    068's body plus the notices list, exactly as 056 built it.
--    Note: in a game already running, notices from earlier days appear once
--    when this lands (they were never shown); each can be dismissed.
--
-- 2. GREED: THE VICTIM IS TOLD (Matthijs: "give a notification when he robs
--    you"). resolve_greed (115) = the same function with clearer notices, and
--    the victim hears about it even when their purse was already empty. The
--    notice says Greed robbed them (Greed is in the public cast anyway), never
--    who Greed is.
--
-- 3. THE GAME MASTER'S ROUND = THE NUMBER OF PLAYERS (Matthijs: "the amount of
--    nights he needs to win is equal to the amount of players at the start of
--    the game"). resolve_gm_endurance (118) = the same function with round 9
--    replaced by the room's player count. Player rows are only ever deleted in
--    the lobby (kick / leave), so during a game every seat is still there —
--    dead, jailed or free — and count(*) is the number the game started with.
--    7 players: he wins when round 7 opens; 15 players: round 15. The client
--    shows the same number (players.length).
--
-- Safe to re-run. Independent of 147–155.

begin;

-- 1 -------------------------------------------------------------------------
create or replace function get_my_secrets_impl(p_player_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v jsonb;
  v_room_id uuid;
  v_dying boolean := false;
  v_succ boolean := false;
  v_torment boolean := false;
  v_bomb_pass boolean := false;
  v_bomb_passto text := null;
  v_notices jsonb;
begin
  select room_id into v_room_id from players where id = p_player_id;
  if v_room_id is not null then
    select
      coalesce(pending_murder_death = p_player_id::text, false),
      coalesce(recent_successor_id = p_player_id::text, false),
      coalesce(torment_target = p_player_id::text, false)
    into v_dying, v_succ, v_torment
    from rooms where id = v_room_id;

    -- Fanaticism bomb I'm holding that I must pass this reflection (received on
    -- an earlier day). Only the holder learns this — bombs are otherwise secret.
    select true, b->>'pass_to'
      into v_bomb_pass, v_bomb_passto
    from rooms r, jsonb_array_elements(r.bombs) b
    where r.id = v_room_id and (b->>'holder')::uuid = p_player_id
      and coalesce((b->>'since')::int, r.day) < r.day
    limit 1;
    v_bomb_pass := coalesce(v_bomb_pass, false);
  end if;

  -- My private notices, oldest first (the client hides the ones I dismissed).
  select coalesce(
    jsonb_agg(jsonb_build_object('id', n.id, 'text', n.text) order by n.created_at),
    '[]'::jsonb)
    into v_notices
  from player_notices n where n.recipient_id = p_player_id;

  select jsonb_build_object(
    'role', ps.role, 'vote', ps.vote,
    'pending_action', ps.pending_action, 'pending_target', ps.pending_target,
    'is_dying_murder', v_dying,
    'is_recent_successor', v_succ,
    'is_tormented', v_torment,
    'extra_lives', coalesce(ps.extra_lives, 0),
    'bomb_must_pass', v_bomb_pass,
    'bomb_pass_to', v_bomb_passto,
    'notices', v_notices)
  into v
  from player_secrets ps where ps.player_id = p_player_id;

  return coalesce(v, jsonb_build_object(
    'role', null, 'vote', null, 'pending_action', null, 'pending_target', null,
    'is_dying_murder', v_dying,
    'is_recent_successor', v_succ,
    'is_tormented', v_torment,
    'extra_lives', 0,
    'bomb_must_pass', v_bomb_pass,
    'bomb_pass_to', v_bomb_passto,
    'notices', v_notices));
end;
$$;
-- Internal: only the gated wrapper get_my_secrets (098) may call this.
revoke all on function get_my_secrets_impl(uuid) from public, anon, authenticated;

-- 2 -------------------------------------------------------------------------
-- Called straight after resolve_role_action (the host's phone in private
-- lobbies, vv_srv_resolve_role_action in public / ranked rooms), so it sees the
-- Soul Energy everyone has LEFT after paying for this reflection's abilities.
create or replace function resolve_greed(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_amt numeric;
begin
  if not vv_is_host(p_room_id) then raise exception 'not host' using errcode = '42501'; end if;

  for r in
    select s.player_id as thief, s.greed_target as victim
    from player_secrets s join players p on p.id = s.player_id
    where p.room_id = p_room_id and s.greed_target is not null
  loop
    -- A Greed who died or was jailed during resolution collects nothing, and
    -- the victim is never touched, so they hear nothing either.
    if exists (select 1 from players
               where id = r.thief and not dead and not in_prison and not in_hospital) then
      v_amt := null;
      select soul_energy into v_amt from players
      where id = r.victim and room_id = p_room_id and not dead for update;

      if coalesce(v_amt, 0) > 0 then
        update players set soul_energy = 0 where id = r.victim;
        update players set soul_energy = soul_energy + v_amt where id = r.thief;
        -- Both sides learn what moved; the victim never learns who Greed is.
        insert into player_notices (room_id, recipient_id, text) values
          (p_room_id, r.thief,
           format('Your hand closed on %s Soul Energy.', round(v_amt))),
          (p_room_id, r.victim,
           format('Greed robbed you tonight: all %s of your Soul Energy is gone.',
                  round(v_amt)));
      elsif v_amt is not null then
        -- Still alive, nothing to take: both hear that the purse was empty.
        insert into player_notices (room_id, recipient_id, text) values
          (p_room_id, r.thief,
           'Their purse was empty. You took nothing.'),
          (p_room_id, r.victim,
           'Greed tried to rob you tonight, but your purse was already empty.');
      end if;
    end if;
  end loop;

  update player_secrets s set greed_target = null
  from players p where p.id = s.player_id and p.room_id = p_room_id
    and s.greed_target is not null;
end;
$$;
grant execute on function resolve_greed(uuid) to anon, authenticated;

-- 3 -------------------------------------------------------------------------
-- The round the Game Master needs = the number of players the game started
-- with, and still playing as it opens: he wins alone. Called right after the
-- day advances (game.ts startNextDay / vv_srv_start_next_day) — an OVERRIDE in
-- the same style as resolve_soul_escape / resolve_soul_last_standing.
create or replace function resolve_gm_endurance(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_day int; v_status text; v_target int;
begin
  if not vv_is_host(p_room_id) then raise exception 'not host' using errcode = '42501'; end if;

  select day, status into v_day, v_status from rooms where id = p_room_id;
  -- Every seat the game started with (rows are only deleted in the lobby).
  select count(*) into v_target from players where room_id = p_room_id;
  if v_status is distinct from 'in_game' or coalesce(v_day, 1) < v_target then
    return false;
  end if;
  if not exists (
    select 1 from players p join player_secrets s on s.player_id = p.id
    where p.room_id = p_room_id and s.role = 'game_master' and not p.dead
  ) then
    return false;
  end if;

  update rooms
     set winner = 'neutral', anomaly_win = 'gm_endurance',
         phase = 'soul_victory_intro', phase_ends_at = null
   where id = p_room_id;
  update players set ready = false where room_id = p_room_id;
  return true;
end;
$$;
grant execute on function resolve_gm_endurance(uuid) to anon, authenticated;

commit;

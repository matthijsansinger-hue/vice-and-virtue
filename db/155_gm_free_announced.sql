-- 155_gm_free_announced.sql (2026-12-06)
--
-- When the Game Master frees someone from prison, everyone hears it
-- (Matthijs: "everyone gets a notification when the game master frees
-- someone … show it at 'what happened' after the role action phase").
-- Until now the freeing was silent, so a freed player just walked out of the
-- dungeon and it looked like a bug.
--
-- How (no long function is re-shipped):
--   * player_secrets.gm_freed_target — whom the Game Master freed on
--     gm_free_day (that day only).
--   * gm_free_prisoner (118) is renamed gm_free_prisoner_core (body untouched,
--     no longer client-callable) and a thin gm_free_prisoner wraps it: after a
--     successful freeing it records the target.
--   * resolve_role_action (the 120 wrapper both room types go through: the
--     host's phone in private lobbies, vv_srv_resolve_role_action in public /
--     ranked rooms) appends {type: 'freed', target_id} to rooms.last_events
--     after the resolver has written the night's deaths and hospitalisations —
--     the list the "What happened" screen (EventSummary) shows everyone. It
--     names the freed player, never the Game Master.
--
-- Safe to re-run.

begin;

alter table player_secrets add column if not exists gm_freed_target uuid;

-- The freeing itself (118), under a new name.
do $$
begin
  if to_regprocedure('gm_free_prisoner_core(uuid, uuid)') is null then
    alter function gm_free_prisoner(uuid, uuid) rename to gm_free_prisoner_core;
  end if;
end;
$$;
revoke all on function gm_free_prisoner_core(uuid, uuid) from public, anon, authenticated;

create or replace function gm_free_prisoner(p_player_id uuid, p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_res jsonb;
begin
  v_res := gm_free_prisoner_core(p_player_id, p_target);
  if coalesce((v_res->>'ok')::boolean, false) then
    update player_secrets set gm_freed_target = p_target where player_id = p_player_id;
  end if;
  return v_res;
end;
$$;
grant execute on function gm_free_prisoner(uuid, uuid) to anon, authenticated;

create or replace function resolve_role_action(p_room_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_phase text; v_day integer; v_freed jsonb;
begin
  if not vv_is_host(p_room_id) then raise exception 'not host' using errcode = '42501'; end if;
  select phase, day into v_phase, v_day from rooms where id = p_room_id for update;
  if v_phase is distinct from 'role_action' then return; end if; -- already resolved
  perform resolve_role_action_impl(p_room_id);

  -- (155) Today's freeings by the Game Master, for "What happened".
  select jsonb_agg(jsonb_build_object('type', 'freed', 'target_id', s.gm_freed_target))
    into v_freed
    from player_secrets s join players p on p.id = s.player_id
   where p.room_id = p_room_id
     and s.gm_free_day = v_day
     and s.gm_freed_target is not null;
  if v_freed is not null then
    update rooms set last_events = coalesce(last_events, '[]'::jsonb) || v_freed
     where id = p_room_id;
  end if;
end; $$;
grant execute on function resolve_role_action(uuid) to anon, authenticated;

commit;

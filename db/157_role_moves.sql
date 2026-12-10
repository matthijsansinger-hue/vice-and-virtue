-- 157_role_moves.sql (2026-12-10)
--
-- Who used an ability on whom, for the map on the "What happened" screen
-- (Matthijs: "when you use your ability on someone everyone can see you move
-- towards that person, but only show the movements in the result screen for
-- the role action phase. Dont make a line, so if multiple people use their
-- ability on each other the situation becomes vague").
--
-- * role_moves: one row per (room, day, who, on whom). Never which ability.
--   Locked (RLS on, no policies). Clients read it only through
--   role_moves_today(room, viewer), which answers only while the room is on
--   the "What happened" screen (phase event_summary), and only for that day.
-- * Queued abilities (kill, protect, hospitalise, swap, torment, the
--   Worshipper/Seeker and Vengeance guesses, sacrifice, Wrath/Love's
--   conversion, the jailed Vengeance's revenge, Gambling's pick), Greed's rob
--   and the Game Master's freeing are read off player_secrets by
--   resolve_role_action just before the resolver clears them. So a target
--   changed during the phase counts once, and bots count too.
-- * Instant abilities leave no trace of who used them. The function that
--   every caller goes through (the players' gated wrappers from 098 AND the
--   bots) is renamed <name>_core, and a thin wrapper with the old name records
--   the move after a success: reveal_role_impl (Certainty), reveal_self_impl
--   (Worshipper/Seeker revealing themselves), gift_soul_energy_impl and
--   grant_extra_life_impl (Generosity), plant_bomb_impl (Fanaticism),
--   sociability_mute (every player Sociability chose) and empathy_read_messages
--   (both players Empathy read). Bodies are untouched.
-- * Not counted: anything used on yourself (Justice guarding herself, the
--   Wandering Soul's ward, Determination's extra life, Gambling's roll),
--   passing a bomb on, and abilities with no target (Empathy's vote reveal,
--   Pride, Love's tie-break, Wrath letting a follower go).
-- * Recording can never undo an ability: every write is in its own
--   exception block, which only logs a warning.
--
-- Run AFTER 155 (this re-ships 155's resolve_role_action wrapper with the
-- snapshot added). Safe to re-run.

begin;

create table if not exists role_moves (
  room_id uuid not null references rooms(id) on delete cascade,
  day integer not null,
  actor_id uuid not null references players(id) on delete cascade,
  target_id uuid not null references players(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (room_id, day, actor_id, target_id)
);
alter table role_moves enable row level security;
revoke all on table role_moves from anon, authenticated;

-- Record that p_actor used an ability on each player in p_targets (a JSON
-- array of ids). Only during role action; only players of the same room; never
-- yourself.
create or replace function vv_log_move(p_actor uuid, p_targets jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_room uuid; v_day integer; v_phase text;
begin
  select r.id, r.day, r.phase into v_room, v_day, v_phase
    from players p join rooms r on r.id = p.room_id
   where p.id = p_actor;
  if v_room is null or v_phase is distinct from 'role_action' then return; end if;
  insert into role_moves (room_id, day, actor_id, target_id)
  select distinct v_room, v_day, p_actor, t.id
    from jsonb_array_elements_text(p_targets) e(val)
    join players t on t.room_id = v_room and t.id::text = e.val
   where t.id <> p_actor
  on conflict do nothing;
exception when others then
  -- A lost move must never undo the ability it belongs to.
  raise warning 'vv_log_move(%): %', p_actor, sqlerrm;
end;
$$;
revoke all on function vv_log_move(uuid, jsonb) from public, anon, authenticated;

-- ---- Instant abilities: rename to _core, wrap, record on success ----------

do $$
begin
  if to_regprocedure('reveal_role_core(uuid, uuid)') is null then
    alter function reveal_role_impl(uuid, uuid) rename to reveal_role_core;
  end if;
  if to_regprocedure('reveal_self_core(uuid, uuid)') is null then
    alter function reveal_self_impl(uuid, uuid) rename to reveal_self_core;
  end if;
  if to_regprocedure('gift_soul_energy_core(uuid, uuid)') is null then
    alter function gift_soul_energy_impl(uuid, uuid) rename to gift_soul_energy_core;
  end if;
  if to_regprocedure('grant_extra_life_core(uuid, uuid)') is null then
    alter function grant_extra_life_impl(uuid, uuid) rename to grant_extra_life_core;
  end if;
  if to_regprocedure('plant_bomb_core(uuid, uuid)') is null then
    alter function plant_bomb_impl(uuid, uuid) rename to plant_bomb_core;
  end if;
  if to_regprocedure('sociability_mute_core(uuid, jsonb)') is null then
    alter function sociability_mute(uuid, jsonb) rename to sociability_mute_core;
  end if;
  if to_regprocedure('empathy_read_messages_core(uuid, uuid, uuid)') is null then
    alter function empathy_read_messages(uuid, uuid, uuid) rename to empathy_read_messages_core;
  end if;
end;
$$;
revoke all on function reveal_role_core(uuid, uuid) from public, anon, authenticated;
revoke all on function reveal_self_core(uuid, uuid) from public, anon, authenticated;
revoke all on function gift_soul_energy_core(uuid, uuid) from public, anon, authenticated;
revoke all on function grant_extra_life_core(uuid, uuid) from public, anon, authenticated;
revoke all on function plant_bomb_core(uuid, uuid) from public, anon, authenticated;
revoke all on function sociability_mute_core(uuid, jsonb) from public, anon, authenticated;
revoke all on function empathy_read_messages_core(uuid, uuid, uuid) from public, anon, authenticated;

-- Certainty: the role on success, null on refusal.
create or replace function reveal_role_impl(p_player_id uuid, p_target_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v text;
begin
  v := reveal_role_core(p_player_id, p_target_id);
  if v is not null then perform vv_log_move(p_player_id, jsonb_build_array(p_target_id)); end if;
  return v;
end; $$;

-- Vice Worshipper / Virtue Seeker revealing themselves to someone.
create or replace function reveal_self_impl(p_player_id uuid, p_target_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare v boolean;
begin
  v := reveal_self_core(p_player_id, p_target_id);
  if coalesce(v, false) then perform vv_log_move(p_player_id, jsonb_build_array(p_target_id)); end if;
  return v;
end; $$;

-- Generosity: a gift of Soul Energy.
create or replace function gift_soul_energy_impl(p_player_id uuid, p_target_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  v := gift_soul_energy_core(p_player_id, p_target_id);
  if coalesce((v->>'ok')::boolean, false) then
    perform vv_log_move(p_player_id, jsonb_build_array(p_target_id));
  end if;
  return v;
end; $$;

-- Generosity: an extra life (on yourself it isn't recorded).
create or replace function grant_extra_life_impl(p_player_id uuid, p_target_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  v := grant_extra_life_core(p_player_id, p_target_id);
  if coalesce((v->>'ok')::boolean, false) then
    perform vv_log_move(p_player_id, jsonb_build_array(p_target_id));
  end if;
  return v;
end; $$;

-- Fanaticism: planting a bomb.
create or replace function plant_bomb_impl(p_fanatic uuid, p_target uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  v := plant_bomb_core(p_fanatic, p_target);
  if coalesce((v->>'ok')::boolean, false) then
    perform vv_log_move(p_fanatic, jsonb_build_array(p_target));
  end if;
  return v;
end; $$;

revoke all on function reveal_role_impl(uuid, uuid) from public, anon, authenticated;
revoke all on function reveal_self_impl(uuid, uuid) from public, anon, authenticated;
revoke all on function gift_soul_energy_impl(uuid, uuid) from public, anon, authenticated;
revoke all on function grant_extra_life_impl(uuid, uuid) from public, anon, authenticated;
revoke all on function plant_bomb_impl(uuid, uuid) from public, anon, authenticated;

-- Sociability: every player she chose (who held thanks to a Communication
-- potion stays hidden — she went to them all the same).
create or replace function sociability_mute(p_player_id uuid, p_targets jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  v := sociability_mute_core(p_player_id, p_targets);
  if coalesce((v->>'ok')::boolean, false) then perform vv_log_move(p_player_id, p_targets); end if;
  return v;
end; $$;
grant execute on function sociability_mute(uuid, jsonb) to anon, authenticated;

-- Empathy reading two players' messages: both of them.
create or replace function empathy_read_messages(p_player_id uuid, p_a uuid, p_b uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  v := empathy_read_messages_core(p_player_id, p_a, p_b);
  if coalesce((v->>'ok')::boolean, false) then
    perform vv_log_move(p_player_id, jsonb_build_array(p_a, p_b));
  end if;
  return v;
end; $$;
grant execute on function empathy_read_messages(uuid, uuid, uuid) to anon, authenticated;

-- ---- Queued abilities: snapshot at resolution ------------------------------

-- 155's wrapper (both room types go through it), plus the snapshot.
create or replace function resolve_role_action(p_room_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_phase text; v_day integer; v_freed jsonb;
begin
  if not vv_is_host(p_room_id) then raise exception 'not host' using errcode = '42501'; end if;
  select phase, day into v_phase, v_day from rooms where id = p_room_id for update;
  if v_phase is distinct from 'role_action' then return; end if; -- already resolved

  -- (157) Who went to whom, before the resolver clears the queued targets.
  -- pending_target is one id, or a JSON array of ids (sacrifice, revenge).
  begin
    insert into role_moves (room_id, day, actor_id, target_id)
    select distinct p_room_id, v_day, x.actor, t.id
      from (
        select s.player_id as actor, e.val as target
          from player_secrets s
          join players a on a.id = s.player_id and a.room_id = p_room_id
          cross join lateral jsonb_array_elements_text(
            case when left(btrim(s.pending_target), 1) = '['
                 then s.pending_target::jsonb
                 else jsonb_build_array(s.pending_target) end
          ) e(val)
         where s.pending_target is not null
           and s.pending_action in ('kill', 'protect', 'intox', 'vengeance_guess',
                                    'sacrifice', 'envy_swap', 'torment',
                                    'worshipper_guess', 'seeker_guess', 'convert',
                                    'vengeance_kill')
        union all
        -- Greed's rob (resolve_greed runs after this and clears it).
        select s.player_id, s.greed_target::text
          from player_secrets s
          join players a on a.id = s.player_id and a.room_id = p_room_id
         where s.greed_target is not null
        union all
        -- The Game Master's freeing today (155).
        select s.player_id, s.gm_freed_target::text
          from player_secrets s
          join players a on a.id = s.player_id and a.room_id = p_room_id
         where s.gm_free_day = v_day and s.gm_freed_target is not null
      ) x
      join players t on t.room_id = p_room_id and t.id::text = x.target
     where t.id <> x.actor
    on conflict do nothing;
  exception when others then
    raise warning 'role_moves snapshot (%): %', p_room_id, sqlerrm;
  end;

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

-- ---- Reading -----------------------------------------------------------------

-- Today's moves as [{a, b}] (a used an ability on b), only on the "What
-- happened" screen; an empty list at any other moment.
create or replace function role_moves_today(p_room_id uuid, p_viewer_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_phase text; v_day integer;
begin
  if not vv_is_me(p_viewer_id)
     or not exists (select 1 from players where id = p_viewer_id and room_id = p_room_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select phase, day into v_phase, v_day from rooms where id = p_room_id;
  if v_phase is distinct from 'event_summary' then return '[]'::jsonb; end if;
  return coalesce(
    (select jsonb_agg(jsonb_build_object('a', actor_id, 'b', target_id)
                      order by actor_id, target_id)
       from role_moves
      where room_id = p_room_id and day = v_day),
    '[]'::jsonb);
end;
$$;
revoke all on function role_moves_today(uuid, uuid) from public;
grant execute on function role_moves_today(uuid, uuid) to anon, authenticated;

commit;

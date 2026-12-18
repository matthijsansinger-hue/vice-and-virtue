-- 162_player_reveal.sql (2026-12-18)
--
-- "The souls have gathered": a 5-second screen with every player of the match
-- (bots too) between the lobby / the queue and the start of the game.
--
-- * New phase 'player_reveal'. Every way a game starts lands in it first:
--   a BEFORE trigger on rooms turns the first move out of the lobby (or the
--   insert of a queue room, which is born in role_select) into player_reveal
--   for 5 seconds and remembers where the game was going
--   (rooms.reveal_next_phase: 'role_select' in 'choose' games, 'role_overview'
--   in 'random' ones) and how long that phase was given
--   (rooms.reveal_next_secs: 30 for role select, null when it has no timer).
--   So assign_roles_and_start and form_match are untouched.
-- * end_player_reveal(room, player): any seated player's client calls it once
--   the 5 seconds are up (and again every second until the phase moves). The
--   server checks the time itself, so an early call does nothing; the first
--   call that's on time moves the room on, which every client sees at once.
--   Role select gets its full 30 seconds from that moment, and the bots'
--   role-select plans (127: pick / lock moments) move up by the reveal's
--   length, so no bot has "picked" before anyone can see the screen.
-- * Nothing is secret here: the screen shows only the seated players, which
--   every client already reads.
--
-- Run after 161. Safe to re-run.

begin;

alter table rooms add column if not exists reveal_next_phase text;
alter table rooms add column if not exists reveal_next_secs integer;

create or replace function vv_player_reveal_gate()
returns trigger
language plpgsql
as $$
begin
  if new.phase in ('role_select', 'role_overview')
     and (tg_op = 'INSERT' or old.phase = 'lobby') then
    new.reveal_next_phase := new.phase;
    new.reveal_next_secs := case
      when new.phase_ends_at is null then null
      else greatest(1, round(extract(epoch from (new.phase_ends_at - now())))::int)
    end;
    new.phase := 'player_reveal';
    new.phase_ends_at := now() + interval '5 seconds';
  end if;
  return new;
end;
$$;

-- BEFORE triggers run in name order: this one ("vv_player_...") runs before
-- vv_stamp_phase_start_trg, which then stamps phase_started_at for the reveal.
drop trigger if exists vv_player_reveal_trg on rooms;
create trigger vv_player_reveal_trg
  before insert or update of phase on rooms
  for each row execute function vv_player_reveal_gate();

create or replace function end_player_reveal(p_room_id uuid, p_player_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  r rooms%rowtype;
  v_shift interval;
begin
  if not vv_is_me(p_player_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from players where id = p_player_id and room_id = p_room_id) then
    return false;
  end if;

  select * into r from rooms where id = p_room_id for update;
  if not found or r.phase is distinct from 'player_reveal' then
    return false;
  end if;
  if now() < coalesce(r.phase_ends_at, r.phase_started_at + interval '5 seconds') then
    return false;
  end if;

  -- Bots planned their role-select pick / lock from the moment the queue room
  -- was made; move those moments up by however long the reveal lasted.
  if coalesce(r.reveal_next_phase, 'role_select') = 'role_select' then
    v_shift := greatest(interval '0', now() - coalesce(r.phase_started_at, now()));
    update player_secrets s
       set bot_memory = jsonb_set(s.bot_memory, '{pick_at}',
             to_jsonb((s.bot_memory->>'pick_at')::timestamptz + v_shift))
      from players p
     where p.id = s.player_id and p.room_id = p_room_id and p.is_bot
       and s.bot_memory ? 'pick_at';
    update player_secrets s
       set bot_memory = jsonb_set(s.bot_memory, '{lock_at}',
             to_jsonb((s.bot_memory->>'lock_at')::timestamptz + v_shift))
      from players p
     where p.id = s.player_id and p.room_id = p_room_id and p.is_bot
       and s.bot_memory ? 'lock_at';
  end if;

  update rooms set
    phase = coalesce(r.reveal_next_phase, 'role_select'),
    phase_ends_at = case
      when coalesce(r.reveal_next_phase, 'role_select') = 'role_select'
        then now() + make_interval(secs => coalesce(r.reveal_next_secs, 30))
      when r.reveal_next_secs is null then null
      else now() + make_interval(secs => r.reveal_next_secs)
    end
  where id = p_room_id;
  return true;
end;
$$;
revoke all on function end_player_reveal(uuid, uuid) from public;
grant execute on function end_player_reveal(uuid, uuid) to anon, authenticated;

commit;

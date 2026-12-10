-- 156_original_role.sql (2026-12-06)
--
-- The end-of-game results show the role a player had before Wrath or Love
-- turned them (Matthijs: "you can also see the role that someone was prior to
-- being turned into virtue or vice"). A conversion overwrites
-- player_secrets.role with vice_worshipper (Wrath) / virtue_seeker (Love), so
-- the old role was simply lost.
--
-- How (no conversion function is re-shipped):
--   * player_secrets.original_role — the role a player was dealt, kept the
--     first time they are converted. A player turned twice (Wrath, then Love)
--     keeps the first one: the role they started the game with.
--   * A BEFORE UPDATE OF role trigger fills it, so every conversion path is
--     covered (the role-action resolver, convert_player, bots). A role that
--     goes back to null (a fresh deal) clears it.
--   * reveal_all_roles (035) also returns original_role. It is still gated to
--     rooms whose game has ended, like the roles themselves.
--
-- Only conversions from now on are recorded; earlier games show nothing.
-- Safe to re-run.

begin;

alter table player_secrets add column if not exists original_role text;

create or replace function vv_keep_original_role()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.role is null then
    new.original_role := null;
  elsif old.role is not null
        and new.role is distinct from old.role
        and new.role in ('vice_worshipper', 'virtue_seeker')
        and old.original_role is null then
    new.original_role := old.role;
  end if;
  return new;
end;
$$;
revoke all on function vv_keep_original_role() from public, anon, authenticated;

drop trigger if exists vv_keep_original_role on player_secrets;
create trigger vv_keep_original_role
  before update of role on player_secrets
  for each row execute function vv_keep_original_role();

-- Every player's role — ONLY once the game has ended (game-over reveal +
-- stats recording). Returns [{ player_id, user_id, role, original_role }].
create or replace function reveal_all_roles(p_room_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_status text;
  v_result jsonb;
begin
  select status into v_status from rooms where id = p_room_id;
  if v_status <> 'ended' then return '[]'::jsonb; end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'player_id', p.id, 'user_id', p.user_id, 'role', s.role,
    'original_role', s.original_role)), '[]'::jsonb)
  into v_result
  from players p join player_secrets s on s.player_id = p.id
  where p.room_id = p_room_id;

  return v_result;
end;
$$;

grant execute on function reveal_all_roles(uuid) to anon, authenticated;

commit;

-- Check (should return 1 row, the trigger):
-- select tgname from pg_trigger where tgname = 'vv_keep_original_role';

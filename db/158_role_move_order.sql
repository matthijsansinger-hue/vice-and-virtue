-- 158_role_move_order.sql (2026-12-10)
--
-- When each ability was used, so the map on the "What happened" screen can
-- walk people over one at a time, in that order (Matthijs: "the map first
-- shows the starting situation, then one by one the character icons move in
-- order based on when they used their ability").
--
-- * Instant abilities were already stamped when they were used (157's
--   wrappers). Queued ones were only read off player_secrets when the role
--   action resolved, so they all carried the same time.
-- * Now a trigger on player_secrets records a queued target the moment it is
--   set during the role action (pending_target / pending_action, Greed's
--   greed_target, the Game Master's gm_freed_target), stamped with the clock.
--   Changing the target replaces the row (and its time); clearing it removes
--   the row. role_moves.queued marks these rows, so an instant ability's row
--   is never touched.
-- * While resolve_role_action runs (the resolver clears the targets) the
--   trigger stands aside: the wrapper sets the transaction-local flag
--   vv.moves_resolving. 157's snapshot stays as the fallback; rows that are
--   already there keep their time.
-- * role_moves_today now also returns t (milliseconds since the epoch), in
--   time order.
-- * Recording can never break an ability: the trigger only logs a warning.
--
-- Run AFTER 157. Safe to re-run.

begin;

alter table role_moves add column if not exists queued boolean not null default false;

-- A queued target was set, changed or cleared: keep role_moves in step.
create or replace function vv_track_queued_move()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room uuid;
  v_day integer;
  v_phase text;
  v_targets text[];
begin
  if coalesce(current_setting('vv.moves_resolving', true), '') = 'on' then
    return new;
  end if;
  select r.id, r.day, r.phase into v_room, v_day, v_phase
    from players p join rooms r on r.id = p.room_id
   where p.id = new.player_id;
  if v_room is null or v_phase is distinct from 'role_action' then
    return new;
  end if;

  -- Everyone this player has an ability queued on right now. pending_target
  -- is one id, or a JSON array of ids (sacrifice, revenge).
  select coalesce(array_agg(distinct q.x), '{}') into v_targets
    from (
      select e.val as x
        from jsonb_array_elements_text(
          case
            when new.pending_target is null
              or new.pending_action is null
              or new.pending_action not in ('kill', 'protect', 'intox', 'vengeance_guess',
                                            'sacrifice', 'envy_swap', 'torment',
                                            'worshipper_guess', 'seeker_guess', 'convert',
                                            'vengeance_kill')
              then '[]'::jsonb
            when left(btrim(new.pending_target), 1) = '['
              then new.pending_target::jsonb
            else jsonb_build_array(new.pending_target)
          end
        ) e(val)
      union all
      select new.greed_target::text where new.greed_target is not null
      union all
      select new.gm_freed_target::text
       where new.gm_freed_target is not null and new.gm_free_day = v_day
    ) q
   where q.x is not null;

  -- A target dropped or changed: its row goes.
  delete from role_moves m
   where m.room_id = v_room and m.day = v_day and m.actor_id = new.player_id
     and m.queued
     and not (m.target_id::text = any (v_targets));

  -- A new target: stamped now. One that was already there keeps its time.
  insert into role_moves (room_id, day, actor_id, target_id, created_at, queued)
  select v_room, v_day, new.player_id, t.id, clock_timestamp(), true
    from players t
   where t.room_id = v_room
     and t.id::text = any (v_targets)
     and t.id <> new.player_id
  on conflict do nothing;

  return new;
exception when others then
  -- A lost time must never undo the ability it belongs to.
  raise warning 'vv_track_queued_move(%): %', new.player_id, sqlerrm;
  return new;
end;
$$;
revoke all on function vv_track_queued_move() from public, anon, authenticated;

drop trigger if exists vv_track_queued_move_trg on player_secrets;
create trigger vv_track_queued_move_trg
  after update of pending_action, pending_target, greed_target, gm_freed_target, gm_free_day
  on player_secrets
  for each row execute function vv_track_queued_move();

-- 157's wrapper, with the flag around the resolver (which clears the targets
-- the trigger would otherwise take as withdrawn).
create or replace function resolve_role_action(p_room_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_phase text; v_day integer; v_freed jsonb;
begin
  if not vv_is_host(p_room_id) then raise exception 'not host' using errcode = '42501'; end if;
  select phase, day into v_phase, v_day from rooms where id = p_room_id for update;
  if v_phase is distinct from 'role_action' then return; end if; -- already resolved

  -- (157) Who went to whom, before the resolver clears the queued targets.
  -- pending_target is one id, or a JSON array of ids (sacrifice, revenge).
  -- (158) Rows the trigger already wrote keep their time.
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

  -- (158) The resolver clears the queued targets: that's not a withdrawal.
  perform set_config('vv.moves_resolving', 'on', true);
  perform resolve_role_action_impl(p_room_id);
  perform set_config('vv.moves_resolving', 'off', true);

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

-- Today's moves as [{a, b, t}] (a used an ability on b at t, milliseconds
-- since the epoch), in time order, only on the "What happened" screen; an
-- empty list at any other moment.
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
    (select jsonb_agg(jsonb_build_object(
                        'a', actor_id,
                        'b', target_id,
                        't', floor(extract(epoch from created_at) * 1000)::bigint)
                      order by created_at, actor_id, target_id)
       from role_moves
      where room_id = p_room_id and day = v_day),
    '[]'::jsonb);
end;
$$;
revoke all on function role_moves_today(uuid, uuid) from public;
grant execute on function role_moves_today(uuid, uuid) to anon, authenticated;

commit;

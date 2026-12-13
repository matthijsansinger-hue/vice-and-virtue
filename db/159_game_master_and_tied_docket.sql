-- 159_game_master_and_tied_docket.sql (2026-12-13)
--
-- Three playtest changes (Matthijs):
--
-- 1. An equal bounty means nobody goes on trial. "Remove the hammer when the
--    amount of SE is equal between people so its clear no one goes to prison".
--    vv_court_close_docket (141) used to break a tie (more backers, then the
--    earliest charge); now a shared highest bounty has no defendant: every
--    stake is refunded and the court is adjourned, exactly like a day without
--    charges. The docket screen drops the gavel seal on a tie.
-- 2. The Game Master can press Done after freeing someone. gm_free_prisoner
--    never marked him as having acted (players.acted_this_day), so his button
--    stayed on "Skip ability & continue".
-- 3. The Game Master no longer walks to the dungeon on "What happened" when he
--    frees someone (it pointed at him). His freeing isn't recorded in
--    role_moves any more: not by the trigger, not by the snapshot in
--    resolve_role_action. Everyone still reads who was freed.
--
-- Each function is the live version with only the marked lines changed.
-- Run AFTER 158. Safe to re-run.

begin;

-- 1. The docket -------------------------------------------------------------

-- Closing the docket: today's only defendant is the player with the most Soul
-- Energy backed against them in total. Their charges are 'tried' (their backers
-- are the prosecutors); every other charge is refunded in full, now. No charges,
-- or the highest total shared by several players (migration 159; it used to go
-- to more backers, then the earliest press) -> adjourned, straight to the new
-- day, nobody jailed.
create or replace function vv_court_close_docket(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_day integer; v_def uuid; x record;
begin
  select day into v_day from rooms where id = p_room_id;
  insert into court_days (room_id, day) values (p_room_id, v_day)
  on conflict (room_id, day) do nothing;

  -- (A player who died or went to prison since can't be tried.)
  -- (159) Only a bounty higher than everyone else's goes on trial. Shared by
  -- two or more players -> no defendant: refunded and adjourned, below.
  with bounties as (
    select c.defendant_id, sum(s.amount) as total
      from court_charges c
      join court_stakes s on s.charge_id = c.id
      join players d on d.id = c.defendant_id
     where c.room_id = p_room_id and c.day = v_day and c.status = 'open'
       and not d.dead and not d.in_prison
     group by c.defendant_id
  ), highest as (
    select b.defendant_id from bounties b
     where b.total = (select max(total) from bounties)
  )
  select h.defendant_id into v_def
    from highest h
   where (select count(*) from highest) = 1;

  if v_def is not null then
    update court_charges set status = 'tried'
     where room_id = p_room_id and day = v_day and status = 'open' and defendant_id = v_def;
  end if;

  for x in
    select s.player_id, s.charge_id, sum(s.amount)::integer as amt
      from court_stakes s join court_charges c on c.id = s.charge_id
     where c.room_id = p_room_id and c.day = v_day and c.status = 'open'
     group by s.player_id, s.charge_id
  loop
    perform vv_court_pay(p_room_id, v_day, x.player_id, x.amt, 'refund', x.charge_id);
  end loop;
  update court_charges set status = 'refunded'
   where room_id = p_room_id and day = v_day and status = 'open';

  if v_def is null then
    update court_days set outcome = 'adjourned' where room_id = p_room_id and day = v_day;
    perform vv_court_finish(p_room_id);
    return;
  end if;

  update rooms set court_defendant_id = v_def where id = p_room_id;
  update court_days set defendant_id = v_def where room_id = p_room_id and day = v_day;
  perform vv_court_rep(p_room_id, v_def, 'trials');
  perform vv_court_enter(p_room_id, 'against', vv_court_n('half'));
end;
$$;
revoke all on function vv_court_close_docket(uuid) from public, anon, authenticated;

-- 2. Freeing a prisoner counts as acting ------------------------------------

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
    -- (159) Like every other ability: he has acted, so his button reads "Done".
    update players set acted_this_day = true where id = p_player_id;
  end if;
  return v_res;
end;
$$;
grant execute on function gm_free_prisoner(uuid, uuid) to anon, authenticated;

-- 3. No walk for the Game Master --------------------------------------------

-- A queued target was set, changed or cleared: keep role_moves in step.
-- (158's version without the Game Master's freeing.)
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
  after update of pending_action, pending_target, greed_target
  on player_secrets
  for each row execute function vv_track_queued_move();

-- 158's wrapper without the Game Master in the snapshot.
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

commit;

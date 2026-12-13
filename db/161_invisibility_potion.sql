-- 161_invisibility_potion.sql (2026-12-13)
--
-- A ninth potion for the Market (Matthijs: "For 50SE you can buy this potion
-- and it makes it that you dont move on the map when you use your ability").
--
-- * buy_potion: 'invisibility', 50 Soul Energy, once per Market. It covers the
--   NEXT role action: player_secrets.potion_invisible_day = that day's number.
--   Nothing has to clear it: the day after, the number no longer matches.
-- * role_moves_today (the "What happened" map) leaves out everyone who is
--   invisible that day. Their moves are still recorded, and what came of their
--   ability still shows (killed, hospitalised, ...): only the walk is hidden.
--   The same for every viewer, the buyer included.
-- * my_potions and spectator_secrets report it ("Bought", and who bought what
--   for the dead).
--
-- Each function is the live version with only the marked lines changed
-- (buy_potion_core and my_potions_impl from 111, role_moves_today from 158,
-- spectator_secrets_impl from 149). Run AFTER 158. Safe to re-run.

begin;

alter table player_secrets add column if not exists potion_invisible_day integer;

create or replace function buy_potion_core(
  p_player_id uuid,
  p_potion text,
  p_target uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room_id uuid;
  v_phase text;
  v_day int;
  v_se numeric;
  v_dead boolean; v_prison boolean; v_hospital boolean;
  v_cost numeric;
  v_target_role text;
  v_target_dead boolean;
  v_armed boolean;
begin
  select p.room_id, r.phase, r.day, p.soul_energy, p.dead, p.in_prison, p.in_hospital
    into v_room_id, v_phase, v_day, v_se, v_dead, v_prison, v_hospital
  from players p join rooms r on r.id = p.room_id
  where p.id = p_player_id;

  if v_room_id is null then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  if v_phase is distinct from 'store' then
    return jsonb_build_object('ok', false, 'error', 'not_store');
  end if;
  if v_dead or v_prison or v_hospital then
    return jsonb_build_object('ok', false, 'error', 'inactive');
  end if;

  v_cost := case p_potion
    when 'kill'          then 300
    when 'hospitalise'   then 200
    when 'protect'       then 200
    when 'camp_reveal'   then 200
    when 'eye'           then 150
    when 'vote_reveal'   then 100
    when 'minigame_mult' then 60
    when 'iron_will'     then 200
    when 'comms'         then 100
    when 'invisibility'  then 50
    else null end;
  if v_cost is null then
    return jsonb_build_object('ok', false, 'error', 'unknown_potion');
  end if;
  -- Iron Will is only sold from round 2 onwards (migration 075).
  if p_potion = 'iron_will' and coalesce(v_day, 1) < 2 then
    return jsonb_build_object('ok', false, 'error', 'not_round_2');
  end if;
  if v_se < v_cost then
    return jsonb_build_object('ok', false, 'error', 'insufficient_se');
  end if;

  -- Minigame x2 (arm once).
  if p_potion = 'minigame_mult' then
    select potion_minigame_mult into v_armed
    from player_secrets where player_id = p_player_id;
    if v_armed then
      return jsonb_build_object('ok', false, 'error', 'already_bought');
    end if;
    update player_secrets set potion_minigame_mult = true
    where player_id = p_player_id;
    update players set soul_energy = soul_energy - v_cost
    where id = p_player_id;
    return jsonb_build_object('ok', true);
  end if;

  -- Vote reveal (arm once): see who votes to imprison you this consultation.
  if p_potion = 'vote_reveal' then
    select potion_vote_reveal into v_armed
    from player_secrets where player_id = p_player_id;
    if v_armed then
      return jsonb_build_object('ok', false, 'error', 'already_bought');
    end if;
    update player_secrets set potion_vote_reveal = true
    where player_id = p_player_id;
    update players set soul_energy = soul_energy - v_cost
    where id = p_player_id;
    return jsonb_build_object('ok', true);
  end if;

  -- Iron Will (arm once): your imprisonment vote counts double this consultation.
  if p_potion = 'iron_will' then
    select potion_iron_will into v_armed
    from player_secrets where player_id = p_player_id;
    if v_armed then
      return jsonb_build_object('ok', false, 'error', 'already_bought');
    end if;
    update player_secrets set potion_iron_will = true
    where player_id = p_player_id;
    update players set soul_energy = soul_energy - v_cost
    where id = p_player_id;
    return jsonb_build_object('ok', true);
  end if;

  -- Communication (arm once): next outreach you may message ANY player
  -- instead of your single locked partner, and reports can't mute you.
  if p_potion = 'comms' then
    select potion_comms into v_armed
    from player_secrets where player_id = p_player_id;
    if v_armed then
      return jsonb_build_object('ok', false, 'error', 'already_bought');
    end if;
    update player_secrets set potion_comms = true
    where player_id = p_player_id;
    update players set soul_energy = soul_energy - v_cost
    where id = p_player_id;
    return jsonb_build_object('ok', true);
  end if;

  -- Invisibility (migration 161, arm once): in the NEXT role action nobody
  -- sees you walk on the "What happened" map. Stored as the day it covers, so
  -- nothing has to clear it.
  if p_potion = 'invisibility' then
    select coalesce(potion_invisible_day > v_day, false) into v_armed
    from player_secrets where player_id = p_player_id;
    if v_armed then
      return jsonb_build_object('ok', false, 'error', 'already_bought');
    end if;
    update player_secrets set potion_invisible_day = v_day + 1
    where player_id = p_player_id;
    update players set soul_energy = soul_energy - v_cost
    where id = p_player_id;
    return jsonb_build_object('ok', true);
  end if;

  -- Protection (self, arm once).
  if p_potion = 'protect' then
    select potion_protect into v_armed
    from player_secrets where player_id = p_player_id;
    if v_armed then
      return jsonb_build_object('ok', false, 'error', 'already_bought');
    end if;
    update player_secrets set potion_protect = true
    where player_id = p_player_id;
    update players set soul_energy = soul_energy - v_cost
    where id = p_player_id;
    return jsonb_build_object('ok', true);
  end if;

  -- Revealing Eye (instant info, repeatable): how many Vices/Virtues are still
  -- active. Returned to the BUYER only - no flag stored.
  if p_potion = 'eye' then
    update players set soul_energy = soul_energy - v_cost
    where id = p_player_id;
    return jsonb_build_object(
      'ok', true,
      'vices', (
        select count(*) from players p join player_secrets s on s.player_id = p.id
        where p.room_id = v_room_id and not p.dead and not p.in_prison and not p.in_hospital
          and vv_role_camp(s.role) = 'vice'
      ),
      'virtues', (
        select count(*) from players p join player_secrets s on s.player_id = p.id
        where p.room_id = v_room_id and not p.dead and not p.in_prison and not p.in_hospital
          and vv_role_camp(s.role) = 'virtue'
      )
    );
  end if;

  -- Camp reveal (instant info, repeatable).
  if p_potion = 'camp_reveal' then
    if p_target is null or p_target = p_player_id then
      return jsonb_build_object('ok', false, 'error', 'bad_target');
    end if;
    select s.role into v_target_role
    from players p join player_secrets s on s.player_id = p.id
    where p.id = p_target and p.room_id = v_room_id;
    if v_target_role is null then
      return jsonb_build_object('ok', false, 'error', 'bad_target');
    end if;
    update players set soul_energy = soul_energy - v_cost
    where id = p_player_id;
    return jsonb_build_object('ok', true, 'camp', vv_role_camp(v_target_role));
  end if;

  -- Kill / Hospitalise (arm a target for the next reflection; one of each).
  if p_potion in ('kill', 'hospitalise') then
    if p_target is null or p_target = p_player_id then
      return jsonb_build_object('ok', false, 'error', 'bad_target');
    end if;
    select p.dead into v_target_dead
    from players p where p.id = p_target and p.room_id = v_room_id;
    if v_target_dead is null or v_target_dead then
      return jsonb_build_object('ok', false, 'error', 'bad_target');
    end if;
    if p_potion = 'kill' then
      select potion_kill_target is not null into v_armed
      from player_secrets where player_id = p_player_id;
      if v_armed then
        return jsonb_build_object('ok', false, 'error', 'already_bought');
      end if;
      update player_secrets set potion_kill_target = p_target
      where player_id = p_player_id;
    else
      select potion_hosp_target is not null into v_armed
      from player_secrets where player_id = p_player_id;
      if v_armed then
        return jsonb_build_object('ok', false, 'error', 'already_bought');
      end if;
      update player_secrets set potion_hosp_target = p_target
      where player_id = p_player_id;
    end if;
    update players set soul_energy = soul_energy - v_cost
    where id = p_player_id;
    return jsonb_build_object('ok', true);
  end if;

  return jsonb_build_object('ok', false, 'error', 'unknown_potion');
end;
$$;
revoke all on function buy_potion_core(uuid, text, uuid) from public, anon, authenticated;

create or replace function my_potions_impl(p_player_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'minigame_mult', coalesce(potion_minigame_mult, false),
    'protect',       coalesce(potion_protect, false),
    'kill',          potion_kill_target is not null,
    'hospitalise',   potion_hosp_target is not null,
    'vote_reveal',   coalesce(potion_vote_reveal, false),
    'iron_will',     coalesce(potion_iron_will, false),
    'comms',         coalesce(potion_comms, false),
    -- (161) Bought in this Market, for the next role action.
    'invisibility',  coalesce(s.potion_invisible_day > r.day, false)
  )
  from player_secrets s
  join players p on p.id = s.player_id
  join rooms r on r.id = p.room_id
  where s.player_id = p_player_id;
$$;
revoke all on function my_potions_impl(uuid) from public, anon, authenticated;

create or replace function spectator_secrets_impl(p_player_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_room uuid;
  v_dead boolean;
  v_user uuid;
  v_hosted boolean;
  v_day integer;
  v_players jsonb;
begin
  select p.room_id, p.dead, p.user_id, coalesce(r.server_hosted, false), r.day
    into v_room, v_dead, v_user, v_hosted, v_day
    from players p join rooms r on r.id = p.room_id
   where p.id = p_player_id;
  if v_room is null or not coalesce(v_dead, false) then
    return jsonb_build_object('ok', false);
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'player_id', p.id,
    'role', s.role,
    'soul_energy', p.soul_energy,
    'pending_action', s.pending_action,
    'pending_target', s.pending_target,
    'vote', s.vote,
    'guesses', s.minigame_guesses,
    'quiz', s.quiz,
    'potions', jsonb_build_object(
      'kill', s.potion_kill_target,
      'hosp', s.potion_hosp_target,
      'protect', coalesce(s.potion_protect, false),
      'mult', coalesce(s.potion_minigame_mult, false),
      'vote_reveal', coalesce(s.potion_vote_reveal, false),
      'iron_will', coalesce(s.potion_iron_will, false),
      'invisibility', coalesce(s.potion_invisible_day > v_day, false)
    )
  ) order by p.created_at), '[]'::jsonb)
  into v_players
  from players p join player_secrets s on s.player_id = p.id
  where p.room_id = v_room
    -- (149) Public / ranked games: only yourself and your friends.
    and (not v_hosted or p.id = p_player_id or vv_are_friends(v_user, p.user_id));

  return jsonb_build_object('ok', true,
                            'scope', case when v_hosted then 'friends' else 'all' end,
                            'players', v_players);
end;
$$;
revoke all on function spectator_secrets_impl(uuid) from public, anon, authenticated;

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
       from role_moves m
      where room_id = p_room_id and day = v_day
        -- (161) Whoever drank an Invisibility potion isn't seen walking.
        and not exists (select 1 from player_secrets s
                         where s.player_id = m.actor_id
                           and s.potion_invisible_day = v_day)),
    '[]'::jsonb);
end;
$$;
revoke all on function role_moves_today(uuid, uuid) from public;
grant execute on function role_moves_today(uuid, uuid) to anon, authenticated;

commit;

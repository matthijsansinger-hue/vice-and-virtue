-- 153_auto_continue.sql (2026-12-04)
--
-- Continue screens move on by themselves (Matthijs: "each time the game
-- processes … it automatically continues after 10 seconds, and when more than
-- 50% pressed continue it immediately skips; the role overview before the
-- game starts: 30 seconds").
--
-- Before: a majority pressing Continue started a 10 s countdown, and with no
-- majority the screen waited forever. Now:
--   * every continue screen has a clock from the moment it opens: 30 s on the
--     cast overview (role_overview), 10 s everywhere else — role reveal,
--     role-action results, Quiz results, Market recap, the vote result, the
--     victory screens, and the court's settlement;
--   * more than half of the players pressing Continue moves on at once.
-- The clock is written to rooms.phase_ends_at so every screen shows it.
--
-- Only two small functions change; everything that calls them is untouched:
--   * vv_srv_continue       — server rooms (public / ranked), every continue
--                             screen except the court's (vv_tick_room);
--   * vv_court_continue_due — the court's settlement, in every room type
--                             (vv_court_step).
-- Private lobbies' other screens are run by the host's phone
-- (lib/useMajorityAdvance.ts `autoSeconds`), same rule.
--
-- Safe to re-run.

begin;

create or replace function vv_srv_continue(p_room_id uuid, p_mode text default 'active')
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total int; v_ready int; v_humans int;
  v_phase text; v_ends timestamptz; v_started timestamptz;
  v_secs int; v_due timestamptz;
begin
  select o_total, o_ready, o_humans into v_total, v_ready, v_humans
    from vv_srv_electorate(p_room_id, p_mode);
  select phase, phase_ends_at, phase_started_at into v_phase, v_ends, v_started
    from rooms where id = p_room_id;

  -- Bots only: still give spectators a moment.
  if v_humans = 0 and now() < coalesce(v_started, now()) + interval '5 seconds' then
    return false;
  end if;

  v_secs := case when v_phase = 'role_overview' then 30 else 10 end;

  if v_phase = 'consultation' then
    -- The vote result screen opens mid-phase: vv_tick_room clears
    -- phase_ends_at on entering it ('voted'), so its clock starts here.
    v_due := coalesce(v_ends, now() + make_interval(secs => v_secs));
  else
    -- Every other screen is its own phase: its clock runs from the phase start
    -- (any phase_ends_at left over from the phase before is replaced).
    v_due := coalesce(v_started + make_interval(secs => v_secs),
                      v_ends,
                      now() + make_interval(secs => v_secs));
  end if;
  if v_ends is distinct from v_due then
    update rooms set phase_ends_at = v_due where id = p_room_id;
  end if;

  -- More than half pressed Continue: go now.
  if v_total > 0 and v_ready * 2 > v_total then
    return true;
  end if;
  return now() >= v_due;
end;
$$;
revoke all on function vv_srv_continue(uuid, text) from public, anon, authenticated;

create or replace function vv_court_continue_due(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total int; v_ready int; v_humans int;
  v_ends timestamptz; v_at timestamptz; v_due timestamptz;
begin
  select o_total, o_ready, o_humans into v_total, v_ready, v_humans
    from vv_srv_electorate(p_room_id, 'active');
  select r.phase_ends_at, d.step_at into v_ends, v_at
    from rooms r left join court_days d on d.room_id = r.id and d.day = r.day
   where r.id = p_room_id;
  if v_humans = 0 then
    return now() >= coalesce(v_at, now()) + make_interval(secs => vv_court_n('bots_grace'));
  end if;

  -- The settlement shows for 10 s at most, from when it opened.
  v_due := coalesce(v_at + interval '10 seconds', v_ends, now() + interval '10 seconds');
  if v_ends is distinct from v_due then
    update rooms set phase_ends_at = v_due where id = p_room_id;
  end if;

  -- More than half pressed Continue: go now.
  if v_total > 0 and v_ready * 2 > v_total then
    return true;
  end if;
  return now() >= v_due;
end;
$$;
revoke all on function vv_court_continue_due(uuid) from public, anon, authenticated;

commit;

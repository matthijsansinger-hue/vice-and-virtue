-- 154_quiz_hint_no_repeat.sql (2026-12-06)
--
-- Quiz hints never repeat (Matthijs: "make sure people can't get the same hint
-- twice"). The hint used to be drawn at random every day, so a player could be
-- told about the same two players again.
--
-- Now a player's hint is always about a PAIR of players they have never been
-- hinted about before. Only once every pair has been used does a pair come
-- back, and then only with a statement they haven't had ("opposite sides" vs
-- "at least one is a Vice/Virtue"). If even that is used up (a tiny game deep
-- into the match), there is no hint that day rather than a repeat.
--
-- How (no re-ship of the long Quiz function — 149's body is untouched):
--   * vv_quiz_fresh_hint(room, player, day) builds the hint from everything
--     that player was told on earlier days (quiz_log). Same odds as before: an
--     "opposite sides" hint or an "at least one is a …" hint 50/50 when both
--     are possible, the camp 50/50, the order of the two names random.
--   * submit_quiz_choice_impl (149) is renamed submit_quiz_choice_core, and a
--     thin submit_quiz_choice_impl takes its place: it runs the core, and on a
--     fresh "hint" choice swaps the core's random hint for a fresh one — in
--     player_secrets.quiz AND in today's quiz_log row (the court checks filed
--     Quiz exhibits against quiz_log, so both must say the same). A choice
--     already made today is returned untouched. Players (submit_quiz_choice)
--     and bots (vv_bot_quiz) both call submit_quiz_choice_impl, so both get it.
--
-- ⚠️ Future edits to the Quiz rules go in submit_quiz_choice_core.
-- Safe to re-run.

begin;

create or replace function vv_quiz_fresh_hint(p_room uuid, p_player uuid, p_day integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_vices uuid[]; v_virtues uuid[]; v_all uuid[];
  v_pool jsonb;
  v_kinds text[]; v_kind text;
  v_camps text[]; v_camp text;
  v_pick jsonb; v_a uuid; v_b uuid;
begin
  -- Who the hint can be about: the other living Vices and Virtues (never an
  -- anomaly), exactly as in the Quiz itself.
  select coalesce(array_agg(p.id) filter (where vv_role_camp(s.role) = 'vice'), '{}'),
         coalesce(array_agg(p.id) filter (where vv_role_camp(s.role) = 'virtue'), '{}')
    into v_vices, v_virtues
    from players p join player_secrets s on s.player_id = p.id
   where p.room_id = p_room and p.id <> p_player and not p.dead;
  v_all := v_vices || v_virtues;
  if coalesce(array_length(v_all, 1), 0) < 2 then
    return null;
  end if;

  with cand as (
    -- "a and b are on opposite sides": one Vice, one Virtue.
    select 'opposite'::text as kind, null::text as camp, v as a, t as b
      from unnest(v_vices) v, unnest(v_virtues) t
    union all
    -- "at least one of a and b is a Vice": a pair with a Vice in it.
    select 'at_least', 'vice', x, y
      from unnest(v_vices) x, unnest(v_all) y where x <> y
    union all
    select 'at_least', 'virtue', x, y
      from unnest(v_virtues) x, unnest(v_all) y where x <> y
  ), keyed as (
    select kind, camp, a, b,
           least(a, b)::text || '|' || greatest(a, b)::text as pair
      from cand
  ), stmt as (
    select distinct on (kind, coalesce(camp, ''), pair) kind, camp, a, b, pair
      from keyed
  ), seen as (
    -- Every hint this player got on an earlier day.
    select h->>'kind' as kind, h->>'camp' as camp,
           least((h->>'a')::uuid, (h->>'b')::uuid)::text || '|' ||
           greatest((h->>'a')::uuid, (h->>'b')::uuid)::text as pair
      from (select q.result->'hint' as h
              from quiz_log q
             where q.room_id = p_room and q.player_id = p_player and q.day < p_day) l
     where jsonb_typeof(h) = 'object' and h ? 'a' and h ? 'b'
  ), new_pair as (
    select s.* from stmt s
     where not exists (select 1 from seen x where x.pair = s.pair)
  ), new_stmt as (
    select s.* from stmt s
     where not exists (select 1 from seen x
                        where x.pair = s.pair and x.kind = s.kind
                          and coalesce(x.camp, '') = coalesce(s.camp, ''))
  ), pool as (
    select * from new_pair
    union all
    select * from new_stmt where not exists (select 1 from new_pair)
  )
  select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'camp', camp, 'a', a, 'b', b)), '[]'::jsonb)
    into v_pool
    from pool;

  if jsonb_array_length(v_pool) = 0 then
    return null;                        -- everything already told: no repeat
  end if;

  -- Same odds as the Quiz: the two kinds 50/50 when both are possible…
  select array_agg(distinct e->>'kind') into v_kinds from jsonb_array_elements(v_pool) e;
  v_kind := case when array_length(v_kinds, 1) > 1
                 then (case when random() < 0.5 then 'opposite' else 'at_least' end)
                 else v_kinds[1] end;
  -- …and for "at least one", the camp 50/50 when both are possible.
  if v_kind = 'at_least' then
    select array_agg(distinct e->>'camp') into v_camps
      from jsonb_array_elements(v_pool) e where e->>'kind' = 'at_least';
    v_camp := case when array_length(v_camps, 1) > 1
                   then (case when random() < 0.5 then 'vice' else 'virtue' end)
                   else v_camps[1] end;
  end if;

  select e into v_pick
    from jsonb_array_elements(v_pool) e
   where e->>'kind' = v_kind
     and (v_kind = 'opposite' or e->>'camp' = v_camp)
   order by random()
   limit 1;

  v_a := (v_pick->>'a')::uuid;
  v_b := (v_pick->>'b')::uuid;
  if random() < 0.5 then
    return case when v_kind = 'opposite'
                then jsonb_build_object('kind', 'opposite', 'a', v_b, 'b', v_a)
                else jsonb_build_object('kind', 'at_least', 'camp', v_camp, 'a', v_b, 'b', v_a) end;
  end if;
  return case when v_kind = 'opposite'
              then jsonb_build_object('kind', 'opposite', 'a', v_a, 'b', v_b)
              else jsonb_build_object('kind', 'at_least', 'camp', v_camp, 'a', v_a, 'b', v_b) end;
end;
$$;
revoke all on function vv_quiz_fresh_hint(uuid, uuid, integer) from public, anon, authenticated;

-- The Quiz itself (149) keeps its body, under a new name.
do $$
begin
  if to_regprocedure('submit_quiz_choice_core(uuid, text, uuid)') is null then
    alter function submit_quiz_choice_impl(uuid, text, uuid) rename to submit_quiz_choice_core;
  end if;
end;
$$;
revoke all on function submit_quiz_choice_core(uuid, text, uuid) from public, anon, authenticated;

create or replace function submit_quiz_choice_impl(
  p_player_id uuid,
  p_choice text,
  p_target uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_before jsonb; v_res jsonb; v_quiz jsonb; v_hint jsonb;
  v_room uuid; v_day integer;
begin
  select quiz into v_before from player_secrets where player_id = p_player_id;
  v_res := submit_quiz_choice_core(p_player_id, p_choice, p_target);

  if p_choice is distinct from 'hint'
     or coalesce((v_res->>'ok')::boolean, false) is not true
     or jsonb_typeof(v_res->'quiz') is distinct from 'object' then
    return v_res;
  end if;
  v_quiz := v_res->'quiz';
  -- Chosen earlier today: that hint stands (a choice is made once a day).
  if v_before is not null and (v_before->>'day') is not distinct from (v_quiz->>'day') then
    return v_res;
  end if;

  select room_id into v_room from players where id = p_player_id;
  v_day := (v_quiz->>'day')::integer;
  v_hint := vv_quiz_fresh_hint(v_room, p_player_id, v_day);
  v_quiz := jsonb_set(v_quiz, '{hint}', coalesce(v_hint, 'null'::jsonb));

  update player_secrets set quiz = v_quiz where player_id = p_player_id;
  -- Keep today's log in step (it took the core's first write).
  update quiz_log
     set result = jsonb_strip_nulls(jsonb_build_object('hint', v_quiz->'hint', 'peek', v_quiz->'peek'))
   where room_id = v_room and day = v_day and player_id = p_player_id;

  return jsonb_build_object('ok', true, 'quiz', v_quiz);
end;
$$;
revoke all on function submit_quiz_choice_impl(uuid, text, uuid) from public, anon, authenticated;

commit;

-- Check (should list submit_quiz_choice_core, submit_quiz_choice_impl and
-- vv_quiz_fresh_hint):
-- select proname from pg_proc
--  where proname in ('submit_quiz_choice_core', 'submit_quiz_choice_impl', 'vv_quiz_fresh_hint');

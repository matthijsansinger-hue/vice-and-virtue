-- 152_conversion_immunity.sql (2026-12-02)
--
-- Wrath and Love: a conversion now fails ONLY on each other.
--
-- Before: the four old S-tier roles (Murder, Empathy, Wrath, Love) were immune
-- to conversion. Tiers are gone from the game, so Matthijs simplified the rule:
-- Wrath can't corrupt Love and Love can't turn Wrath; every other role of the
-- wanted camp can be converted — Murder (by Love) and Empathy (by Wrath)
-- included. The 250 SE is still spent either way.
--
-- How: the resolver (resolve_role_action_impl, last defined in migration 113)
-- decides immunity with `vv_role_tier(target) is distinct from 'S'`.
-- vv_role_tier has had no other live caller since the class deal (116 — the
-- one other function that calls it, assign_camp_roles, is the retired ranked
-- loadout and nothing calls it any more). So instead of re-shipping the 16 KB
-- resolver (whose live copy may have drifted from the repo), vv_role_tier now
-- answers 'S' only for the immune roles, and vv_role_immune() names the rule.
--
-- Safe to re-run.

begin;

-- The roles Wrath / Love can't convert: each other.
create or replace function vv_role_immune(p_role text)
returns boolean
language sql
immutable
as $$
  select coalesce(p_role in ('wrath', 'love'), false);
$$;

-- Deprecated: kept only because the conversion check in
-- resolve_role_action_impl reads it. 'S' = immune to conversion, null = not.
create or replace function vv_role_tier(p_role text)
returns text
language sql
immutable
as $$
  select case when vv_role_immune(p_role) then 'S' else null end;
$$;

commit;

-- Check (should list exactly wrath and love):
-- select r from unnest(array['murder','empathy','wrath','love','justice','envy']) r
-- where vv_role_tier(r) = 'S';

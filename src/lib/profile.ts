// Profile editing: update profile fields, equip the banner colour + ornament, and save the
// customizable character (the layered avatar that replaced uploaded photos).

import { supabase } from "./supabase";
import { normalizeCharacter, type CharacterConfig } from "./character";

// Fired after the signed-in player's own profile changes (character, featured
// badges, colours) so every useAuth() re-reads it. The hub loads the profile
// once and keeps it: without this, a new pick only showed after a reload, and
// switching hub tabs even showed the old one again.
export const PROFILE_CHANGED_EVENT = "vv-profile-changed";

function announceProfileChange(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT));
}

// Update the current user's profile fields (only the ones provided). The
// per-user "update own row" RLS policy (db/020_profiles.sql) makes a plain
// update safe — no RPC needed.
export async function updateProfile(fields: {
  favorite_role?: string | null;
  appearance?: CharacterConfig | null;
  featured_badges?: string[];
}): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("You must be logged in.");

  const { error } = await supabase
    .from("profiles")
    .update(fields)
    .eq("id", user.id);
  if (error) throw error;
  announceProfileChange();
}

// Persist the player's customized character. Normalized first so the stored
// jsonb is always a complete, valid config (every reader can trust it).
export async function saveCharacter(character: CharacterConfig): Promise<void> {
  await updateProfile({ appearance: normalizeCharacter(character) });
}

// Equip (or clear) a banner colour (level) or an ornament (highest rank). The
// server checks the pick (set_cosmetic_color / set_banner_ornament, migration
// 163); pass null for the default / none. Returns whether it stuck.
type EquipResult = { ok: boolean; reason?: string; level?: number; needed?: number };

export async function setBannerColor(tier: string | null): Promise<EquipResult> {
  const { data, error } = await supabase.rpc("set_cosmetic_color", { p_kind: "banner", p_tier: tier });
  if (error) throw error;
  const result = (data as EquipResult | null) ?? { ok: false };
  if (result.ok) announceProfileChange();
  return result;
}

export async function setBannerOrnament(tier: string | null): Promise<EquipResult> {
  const { data, error } = await supabase.rpc("set_banner_ornament", { p_tier: tier });
  if (error) throw error;
  const result = (data as EquipResult | null) ?? { ok: false };
  if (result.ok) announceProfileChange();
  return result;
}

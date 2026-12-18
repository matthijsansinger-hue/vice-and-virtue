// Clip registry, keyed by `name`. In the game only `imprison_gate` still plays
// (ImprisonReveal); the rest are old phase / intro clips for the dev gallery.
// The roles' clips were deleted 2026-12-18: using an ability shows the role's
// drawing instead (components/RolePortrait.tsx).

import type { ClipConfig } from "./engine";

import abyss_flight from "./clips/abyss_flight";
import black_market from "./clips/black_market";
import classified_whisper from "./clips/classified_whisper";
import clues_gathered from "./clips/clues_gathered";
import council_vote from "./clips/council_vote";
import imprison_gate from "./clips/imprison_gate";
import use_role_ability from "./clips/use_role_ability";
import vices_vs_virtues from "./clips/vices_vs_virtues";

const ALL: ClipConfig[] = [
  abyss_flight,
  black_market,
  classified_whisper,
  clues_gathered,
  council_vote,
  imprison_gate,
  use_role_ability,
  vices_vs_virtues,
];

export const CLIPS: Record<string, ClipConfig> = Object.fromEntries(
  ALL.map((c) => [c.name, c]),
);

export function getClip(name: string): ClipConfig | undefined {
  return CLIPS[name];
}

// Sorted clip names — used by the dev preview gallery.
export const CLIP_NAMES: string[] = ALL.map((c) => c.name).sort();

"use client";

import { useState } from "react";
import { gmFreePrisoner } from "@/lib/game";
import type { Player } from "@/lib/types";
import { useAbilityAnimation } from "@/components/animations/AnimationProvider";
import { clipForAbility } from "@/lib/animations/abilityClips";
import { AbilityPanel, ParchmentCard, CostLine, TargetList } from "./ui";

const COST = 100;

// The Game Master (neutral anomaly, migration 118). He wins ALONE if the game
// is still being played as the night begins whose number equals the number of
// players it started with (migration 160; it was round 9 in every game), so
// every player he keeps in the game works for him.
//
// Using it marks him as having acted (acted_this_day, migration 159), like every
// other ability: his button then reads "Done", and this panel stays on its
// "done" card after a refresh or once he has let himself out.
//
// Freeing costs 100 SE, once a day — deliberately far cheaper than the communal
// 500 SE prison fund. It runs here in Role action rather than the Market
// specifically so a JAILED Game Master can still use it, including on himself;
// otherwise jailing him would end his game on the spot.
export function GameMasterAction({
  myPlayer,
  players,
  day,
}: {
  myPlayer: Player;
  players: Player[];
  day: number;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [freed, setFreed] = useState<string | null>(null);
  const { play } = useAbilityAnimation();

  const canAfford = myPlayer.soul_energy >= COST;
  // Everyone who started keeps their seat (dead and imprisoned included), so
  // the whole list is the starting count — the server counts the same rows.
  const winNight = players.length;

  // Himself included — being jailed is exactly when he needs this.
  const prisoners = players.filter((p) => p.in_prison && !p.dead);

  async function free(id: string) {
    if (busy || !canAfford) return;
    setBusy(true);
    setError(null);
    try {
      const res = await gmFreePrisoner(myPlayer.id, id);
      if (!res.ok) {
        setError(
          res.reason === "insufficient_se"
            ? "Not enough Soul Energy."
            : res.reason === "already_used"
              ? "You've already freed someone today."
              : res.reason === "not_imprisoned"
                ? "They're not in prison."
                : "Couldn't do that right now."
        );
        return;
      }
      setFreed(id);
      await play(clipForAbility("game_master"));
    } catch {
      setError("Couldn't do that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const goal = (
    <p className="mt-2 rounded-lg border border-soul/30 bg-soul/10 px-3 py-2 text-xs text-cream/85">
      <strong>Your win:</strong> this game started with {winNight} players, so you win
      alone when night {winNight} begins. You only have to be alive, even in prison. This
      is night {day}.
    </p>
  );

  if (freed || myPlayer.acted_this_day) {
    const name = players.find((p) => p.id === freed)?.name;
    return (
      <ParchmentCard kicker="Game Master — done">
        <p className="mt-2">
          {!freed
            ? "You opened a cell today."
            : freed === myPlayer.id
              ? "You let yourself out."
              : `${name ?? "The prisoner"} is free again.`}{" "}
          You can free someone again tomorrow.
        </p>
      </ParchmentCard>
    );
  }

  return (
    <AbilityPanel title="Game Master">
      {goal}
      <p className="mt-3 text-sm text-cream/80">
        Once a day, free one player from prison for 100 &mdash; or{" "}
        <strong>yourself</strong>, if you&rsquo;re the one locked up. Everyone
        sees who was freed, but not who you are.
      </p>
      <CostLine have={myPlayer.soul_energy} cost={COST} />

      {prisoners.length === 0 ? (
        <p className="mt-4 text-sm text-cream/60 italic">
          Nobody is in prison right now.
        </p>
      ) : !canAfford ? (
        <p className="mt-4 text-sm text-red-300 italic">
          Not enough Soul Energy.
        </p>
      ) : (
        <TargetList
          targets={prisoners.map((p) => ({
            id: p.id,
            name: p.id === myPlayer.id ? `${p.name} (you)` : p.name,
          }))}
          onPick={(t) => free(t.id)}
          disabled={busy}
        />
      )}
      {error && <p className="mt-2 text-sm text-red-300 italic">{error}</p>}
    </AbilityPanel>
  );
}

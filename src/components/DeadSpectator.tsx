"use client";

// The omniscient spectator view for DEAD players. Living players are routed to
// the normal phase components; dead players see this instead during the secret
// phases (role_action, minigame, outreach, store, consultation). It reveals the
// secret per-player snapshot via the dead-gated `spectator_secrets` RPC
// (migration 093) and, in outreach, every private chat (dm_messages, open RLS).
// Read-only — plus the dead-only chat at the bottom.

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { heading, staggerContainer, fadeUp } from "@/components/ui/royal";
import { supabase } from "@/lib/supabase";
import { displayedName } from "@/lib/swaps";
import { gameColors, type GameColor } from "@/lib/gameColors";
import { getRole, type Camp } from "@/lib/roles";
import { RoleIcon } from "./RoleIcon";
import { DeadChat } from "./DeadChat";
import { CastleView } from "./castle/CastleView";
import type { QuizResult } from "@/lib/quiz";
import type { Player, Room, DirectMessage } from "@/lib/types";

type Potions = {
  kill: string | null;
  hosp: string | null;
  protect: boolean;
  mult: boolean;
  vote_reveal: boolean;
  iron_will: boolean;
  invisibility?: boolean; // migration 161
};
type Secret = {
  player_id: string;
  role: string | null;
  soul_energy: number;
  pending_action: string | null;
  pending_target: string | null;
  vote: string | null;
  // This player's Quiz choice (migration 122); may be from an earlier day.
  quiz: QuizResult | null;
  potions: Potions;
};

const PHASE_LABEL: Record<string, string> = {
  role_action: "Role action",
  minigame: "Quiz",
  outreach: "Outreach",
  store: "Market",
  consultation: "Consultation",
};

// Humanised role-action verbs (pending_action) for the role-action panel.
const ACTION_LABEL: Record<string, string> = {
  kill: "Kill",
  protect: "Protect",
  intox: "Hospitalise",
  sacrifice: "Sacrifice",
  vengeance_guess: "Vengeance",
  envy_swap: "Swap with",
  torment: "Torment",
  convert: "Corrupt",
  reach: "Turn",
};

export function DeadSpectator({
  room,
  players,
  myPlayer,
}: {
  room: Room;
  players: Player[];
  myPlayer: Player | null;
}) {
  const [secrets, setSecrets] = useState<Map<string, Secret>>(new Map());
  const [dms, setDms] = useState<DirectMessage[]>([]);
  // 'all' in a private lobby; 'friends' in a public / ranked game, where the
  // dead only watch their friends (migration 149 — the server returns just
  // them, and only DMs involving them).
  const [scope, setScope] = useState<"all" | "friends" | null>(null);
  const [watchPick, setWatchPick] = useState<string | null>(null);

  // Poll the dead-gated snapshot (and, in outreach, all DMs) every 2.5s so the
  // view stays live as votes / purchases land.
  useEffect(() => {
    if (!myPlayer) return;
    let active = true;
    async function poll() {
      const { data } = await supabase.rpc("spectator_secrets", {
        p_player_id: myPlayer!.id,
      });
      if (!active) return;
      const d = data as { ok?: boolean; scope?: "all" | "friends"; players?: Secret[] } | null;
      if (d?.ok && Array.isArray(d.players)) {
        setSecrets(new Map(d.players.map((s) => [s.player_id, s])));
        setScope(d.scope === "friends" ? "friends" : "all");
      }
      if (room.phase === "outreach") {
        const { data: dmData } = await supabase
          .from("dm_messages")
          .select("*")
          .eq("room_id", room.id)
          .eq("day", room.day)
          .order("created_at", { ascending: true });
        if (active) setDms((dmData ?? []) as DirectMessage[]);
      }
    }
    poll();
    const t = setInterval(poll, 2500);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [myPlayer?.id, room.id, room.phase, room.day]); // eslint-disable-line react-hooks/exhaustive-deps

  const ordered = useMemo(
    () => [...players].sort((a, b) => (a.created_at < b.created_at ? -1 : 1)),
    [players]
  );

  const nameOf = (id: string | null | undefined) => {
    if (!id) return "?";
    if (id === "skip") return "skip";
    const p = players.find((x) => x.id === id);
    return p ? displayedName(p, room, players, myPlayer?.id) : "?";
  };

  // The dead see all — so next to each person named in a Quiz hint / peek, show
  // who they ACTUALLY are. Read off the same secrets snapshot as the rest of this view; the role id
  // reflects any Wrath/Love conversion, since converting rewrites
  // player_secrets.role rather than storing a separate camp.
  const truthOf = (id: string) => {
    const def = getRole(secrets.get(id)?.role);
    return def ? { camp: def.camp, roleName: def.name } : null;
  };

  function actionText(s: Secret): string | null {
    if (!s.pending_action) return null;
    const label = ACTION_LABEL[s.pending_action] ?? s.pending_action;
    if (!s.pending_target) return label;
    let targets: string[] = [];
    try {
      const parsed = JSON.parse(s.pending_target);
      targets = Array.isArray(parsed) ? parsed.map((t) => nameOf(String(t))) : [nameOf(s.pending_target)];
    } catch {
      targets = [nameOf(s.pending_target)];
    }
    return targets.length ? `${label} → ${targets.join(", ")}` : label;
  }

  function potionText(po: Potions): string[] {
    const parts: string[] = [];
    if (po.kill) parts.push(`Kill → ${nameOf(po.kill)}`);
    if (po.hosp) parts.push(`Hospitalise → ${nameOf(po.hosp)}`);
    if (po.protect) parts.push("Protection");
    if (po.mult) parts.push("Quiz ×2");
    if (po.vote_reveal) parts.push("Vote reveal");
    if (po.iron_will) parts.push("Iron Will");
    if (po.invisibility) parts.push("Invisibility");
    return parts;
  }

  const label = PHASE_LABEL[room.phase] ?? room.phase;

  // Public / ranked: whose screen you're watching — one friend at a time.
  const friendsOnly = scope === "friends";
  const friends = ordered.filter((p) => p.id !== myPlayer?.id && secrets.has(p.id));
  const watchId = friendsOnly
    ? friends.find((p) => p.id === watchPick)?.id ?? friends[0]?.id ?? null
    : null;
  const shown = friendsOnly ? ordered.filter((p) => p.id === watchId) : ordered;
  const shownDms = friendsOnly
    ? dms.filter((m) => m.sender_id === watchId || m.recipient_id === watchId)
    : dms;

  // Names as this game's colour banners (as everywhere else in the game), so
  // you can follow who says what across the chats.
  const colors = useMemo(() => gameColors(room.id, players.map((p) => p.id)), [room.id, players]);
  const colorOf = (id: string) => colors.get(players.find((p) => p.id === id)?.shown_as ?? id);
  const chip = (id: string) => <NameChip name={nameOf(id)} color={colorOf(id)} />;

  return (
    <main className="flex min-h-screen flex-col items-center bg-[#181226] px-4 pb-10 pt-16 text-cream">
      <motion.div
        className="w-full max-w-2xl"
        initial="hidden"
        animate="show"
        variants={staggerContainer}
      >
        <motion.div variants={fadeUp} className="text-center">
          <p className={`text-xs uppercase tracking-[0.3em] text-red-300/80 ${heading}`}>
            Spectating &mdash; you&rsquo;re dead
          </p>
          <p className={`mt-1 text-2xl font-bold text-gold ${heading}`}>
            Day {room.day} &middot; {label}
          </p>
          <p className="mt-1 text-xs text-cream/55">
            {friendsOnly
              ? "In public and ranked games the dead only watch their friends. This updates live."
              : "The dead see all. This updates live."}
          </p>
        </motion.div>

        {friendsOnly && (
          <motion.div variants={fadeUp} className="mt-4">
            {friends.length === 0 ? (
              <p className="rounded-xl border border-gold/25 bg-black/25 px-3 py-3 text-center text-sm text-cream/70">
                None of your friends are in this game, so there&rsquo;s nobody to watch. You can still talk
                with the dead below.
              </p>
            ) : (
              <div role="tablist" aria-label="Whose screen to watch" className="flex flex-wrap justify-center gap-2">
                {friends.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={f.id === watchId}
                    onClick={() => setWatchPick(f.id)}
                    className={
                      "rounded-lg p-0.5 focus-visible:outline-2 focus-visible:outline-gold " +
                      (f.id === watchId ? "ring-2 ring-gold" : "opacity-70 hover:opacity-100")
                    }
                  >
                    {chip(f.id)}
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {room.phase === "role_action" && (
          <motion.div variants={fadeUp} className="mt-5">
            <CastleView room={room} players={players} myPlayerId={myPlayer?.id ?? null} />
          </motion.div>
        )}

        <motion.div variants={fadeUp} className="mt-5">
          {room.phase === "outreach" ? (
            <OutreachThreads dms={shownDms} chip={chip} />
          ) : (
            <ul className="flex flex-col gap-2">
              {shown.map((p) => {
                const s = secrets.get(p.id);
                return (
                  <li
                    key={p.id}
                    className="rounded-xl border border-gold/25 bg-black/25 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      {s?.role && (
                        <RoleIcon
                          roleId={s.role}
                          camp={getRole(s.role)?.camp ?? "vice"}
                          className="h-8 w-8 shrink-0"
                        />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-cream">
                          {displayedName(p, room, players, myPlayer?.id)}
                          {p.dead && <span className="ml-1.5 text-xs text-red-300/70">(dead)</span>}
                          {p.in_prison && <span className="ml-1.5 text-xs text-slate-300/70">(prison)</span>}
                          {p.in_hospital && <span className="ml-1.5 text-xs text-emerald-200/70">(hospital)</span>}
                        </span>
                        <span className="block text-xs text-cream/60">
                          {s?.role ? getRole(s.role)?.name : "?"} &middot;{" "}
                          {s?.soul_energy ?? p.soul_energy} SE
                        </span>
                      </span>
                    </div>

                    {/* Per-phase secret line. */}
                    {s && (
                      <div className="mt-1.5 text-sm">
                        {room.phase === "role_action" &&
                          (actionText(s) ? (
                            <span className="text-gold/90">{actionText(s)}</span>
                          ) : (
                            <span className="text-cream/40">no action yet</span>
                          ))}

                        {room.phase === "store" &&
                          (potionText(s.potions).length ? (
                            <span className="text-gold/90">{potionText(s.potions).join(" · ")}</span>
                          ) : (
                            <span className="text-cream/40">nothing bought</span>
                          ))}

                        {room.phase === "consultation" &&
                          (s.vote ? (
                            <span className="text-gold/90">
                              voted {s.vote === "skip" ? "skip" : `→ ${nameOf(s.vote)}`}
                            </span>
                          ) : (
                            <span className="text-cream/40">no vote yet</span>
                          ))}

                        {room.phase === "minigame" && (
                          <QuizLine
                            quiz={s.quiz && s.quiz.day === room.day ? s.quiz : null}
                            nameOf={nameOf}
                            truthOf={truthOf}
                          />
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </motion.div>

        <motion.div variants={fadeUp} className="mt-6">
          <DeadChat room={room} players={players} myPlayer={myPlayer} />
        </motion.div>
      </motion.div>
    </main>
  );
}

// Quiz-phase panel: which of the three options this player took (migration
// 122). Because the dead are omniscient, anyone named in a hint or peek also
// carries their REAL camp + role.
function QuizLine({
  quiz,
  nameOf,
  truthOf,
}: {
  quiz: QuizResult | null;
  nameOf: (id: string) => string;
  truthOf: (id: string) => { camp: Camp; roleName: string } | null;
}) {
  if (!quiz) return <span className="text-cream/40">hasn&rsquo;t chosen yet</span>;
  const campLabel = (t: string) =>
    t === "vice" ? "Vice" : t === "virtue" ? "Virtue" : "Neutral";
  const campColor = (t: string) =>
    t === "vice"
      ? "text-consultation-bg"
      : t === "virtue"
        ? "text-consultation-fg"
        : "text-violet-300";
  const who = (id: string) => {
    const truth = truthOf(id);
    return (
      <>
        <span className="text-cream/90">{nameOf(id)}</span>
        {truth && (
          <span className={campColor(truth.camp)}>
            {" "}({campLabel(truth.camp)} &middot; {truth.roleName})
          </span>
        )}
      </>
    );
  };
  const dazzled = quiz.dazzled ? <span className="text-red-300"> &middot; dazzled, 0 SE</span> : null;

  if (quiz.choice === "points") {
    return (
      <span className="text-xs text-gold/90">
        took {quiz.points} Soul Energy{dazzled}
      </span>
    );
  }
  if (quiz.choice === "hint") {
    return (
      <span className="text-xs leading-snug">
        <span className="text-gold/90">took {quiz.points} + a hint</span>
        {dazzled}
        {quiz.hint && (
          <>
            <span className="text-cream/40"> &mdash; </span>
            {who(quiz.hint.a)}
            <span className="text-cream/40"> &amp; </span>
            {who(quiz.hint.b)}
            <span className="text-cream/60">
              {" "}
              {quiz.hint.kind === "opposite"
                ? "are on opposite sides"
                : `— at least one is ${campLabel(quiz.hint.camp)}`}
            </span>
          </>
        )}
      </span>
    );
  }
  return (
    <span className="text-xs leading-snug">
      <span className="text-gold/90">read a soul</span>
      {quiz.peek && (
        <>
          <span className="text-cream/40"> &rarr; </span>
          {who(quiz.peek.target)}
        </>
      )}
    </span>
  );
}

function NameChip({ name, color }: { name: string; color: GameColor | undefined }) {
  return (
    <span
      title={color?.label}
      className="inline-flex max-w-full items-center truncate rounded-md px-1.5 text-xs font-semibold leading-5 shadow-[0_1px_2px_rgba(0,0,0,.35)] align-middle"
      style={{
        background: color?.background ?? "#e9dcb5",
        color: color ? (color.lightText ? "#fff7e6" : "#1c140c") : "#1c140c",
      }}
    >
      {name}
    </span>
  );
}

function OutreachThreads({
  dms,
  chip,
}: {
  dms: DirectMessage[];
  chip: (id: string) => ReactNode;
}) {
  const threads = useMemo(() => {
    const m = new Map<string, DirectMessage[]>();
    for (const msg of dms) {
      const key = [msg.sender_id, msg.recipient_id].sort().join("|");
      const arr = m.get(key);
      if (arr) arr.push(msg);
      else m.set(key, [msg]);
    }
    return [...m.values()];
  }, [dms]);

  if (threads.length === 0)
    return <p className="text-center text-sm text-cream/50">No chats yet today.</p>;

  return (
    <div className="flex flex-col gap-3">
      {threads.map((thread) => {
        const a = thread[0].sender_id;
        const b = thread[0].recipient_id;
        return (
          <div key={a + b} className="rounded-xl border border-gold/25 bg-black/25 p-3">
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-gold/80">
              {chip(a)}
              <span aria-label="talking with">&harr;</span>
              {chip(b)}
            </p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {thread.map((m) => (
                <li key={m.id} className="flex items-start gap-1.5 text-sm">
                  <span className="shrink-0">{chip(m.sender_id)}</span>
                  <span className="text-cream/85">{m.text}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

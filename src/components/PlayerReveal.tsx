"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { endPlayerReveal } from "@/lib/game";
import { usePlayerCharacters } from "@/lib/usePlayerCharacters";
import { heading } from "./ui/royal";
import { PlayerIdentityCard, CARD_HEIGHT } from "./PlayerIdentityCard";
import type { Player, Room } from "@/lib/types";

// "The souls have gathered" (player_reveal, migration 162): the first five
// seconds of every game. Everyone in the match — bots too — stands on the
// castle in the void as their avatar card + name banner, like an ensemble
// poster. No timer, no buttons, no motion; nothing about roles or camps.
// When the five seconds are up every client asks the server to move on
// (endPlayerReveal); the server checks the time, so the phase changes once,
// for everyone at the same moment, into role select (or the cast).

// Space between cards, as a share of a card's width (the same across and down).
const GAP = 0.14;
// The most a card may be wide, so six players don't turn into giants.
const MAX_CARD_PX = 230;

type Cosmetics = {
  nameColor: string | null;
  bannerColor: string | null;
  badges: string[];
};

// Landscape screens: two rows, ceil(n / 2) columns, as the poster is meant to
// be. A portrait phone can't fit ten columns at a readable size, so there it
// picks the column count (2–5) that gives the biggest cards.
function gridFor(n: number, w: number, h: number): { cols: number; rows: number } {
  const twoRows = { cols: Math.max(1, Math.ceil(n / 2)), rows: n > 1 ? 2 : 1 };
  if (w >= h) return twoRows;
  let best = twoRows;
  let bestW = 0;
  for (let cols = 2; cols <= Math.min(5, n); cols++) {
    const rows = Math.ceil(n / cols);
    const cw = Math.min(
      w / (cols + (cols - 1) * GAP),
      h / (rows * CARD_HEIGHT + (rows - 1) * GAP)
    );
    // A bigger card wins; at (about) the same size, fewer empty slots.
    const empties = cols * rows - n;
    const bestEmpties = best.cols * best.rows - n;
    if (cw > bestW * 1.04 || (cw > bestW * 0.96 && empties < bestEmpties)) {
      best = { cols, rows };
      bestW = cw;
    }
  }
  return best;
}

export function PlayerReveal({
  room,
  players,
  myPlayer,
}: {
  room: Room;
  players: Player[];
  myPlayer: Player | null;
}) {
  // Seats in join order, so every phone shows the same poster.
  // (`players` are the room page's display rows: names already numbered
  // for duplicates, and no Envy swap outside Outreach.)
  const seated = [...players].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const characters = usePlayerCharacters(seated);

  // Banner + name colours and featured badges for account players. The cards
  // wait for them (a second at most), so nobody's cosmetics pop in late.
  const userKey = [...new Set(seated.map((p) => p.user_id).filter((x): x is string => !!x))]
    .sort()
    .join(",");
  const [cosmetics, setCosmetics] = useState<Record<string, Cosmetics> | null>(
    userKey ? null : {}
  );
  useEffect(() => {
    if (!userKey) return;
    let active = true;
    const giveUp = setTimeout(() => active && setCosmetics((c) => c ?? {}), 1500);
    supabase
      .from("profiles")
      .select("id, featured_badges, name_color, banner_color")
      .in("id", userKey.split(","))
      .then(({ data }) => {
        if (!active) return;
        const next: Record<string, Cosmetics> = {};
        for (const row of data ?? []) {
          next[row.id as string] = {
            nameColor: row.name_color ?? null,
            bannerColor: row.banner_color ?? null,
            badges: row.featured_badges ?? [],
          };
        }
        setCosmetics(next);
      });
    return () => {
      active = false;
      clearTimeout(giveUp);
    };
  }, [userKey]);
  const charactersReady = seated.every((p) => !p.user_id || characters[p.id] != null);
  const ready = cosmetics !== null && charactersReady;

  // Grid shape from the window's shape (only re-read on resize: static otherwise).
  const [shape, setShape] = useState({ w: 1366, h: 768 });
  useEffect(() => {
    const read = () => setShape({ w: window.innerWidth, h: window.innerHeight });
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  const { cols, rows } = gridFor(seated.length, shape.w, shape.h);

  // Move on when the five seconds are up: every seated client asks, the server
  // decides. Retries every second (clock differences, a lost request) until
  // the new phase unmounts this screen.
  const myId = myPlayer?.id ?? null;
  useEffect(() => {
    if (!myId) return;
    const endsAt = room.phase_ends_at ? Date.parse(room.phase_ends_at) : Date.now() + 5000;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const attempt = async () => {
      if (stopped) return;
      await endPlayerReveal(room.id, myId).catch(() => false);
      if (!stopped) timer = setTimeout(attempt, 1000);
    };
    timer = setTimeout(attempt, Math.max(0, endsAt - Date.now()));
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [room.id, room.phase_ends_at, myId]);

  // Card width: the largest that fits the area both ways (with equal gaps
  // across and down), capped. 100cqw / 100cqh = the grid area's size.
  const cardW =
    `min(calc(100cqw / ${cols + (cols - 1) * GAP}), ` +
    `calc(100cqh / ${rows * CARD_HEIGHT + (rows - 1) * GAP}), ${MAX_CARD_PX}px)`;

  return (
    <main
      className="castle-void-bg pointer-events-none fixed inset-0 z-40 flex select-none flex-col overflow-hidden text-cream"
      aria-label="The souls have gathered"
    >
      {/* Depth: a dark wash from the top and bottom, and a vignette. */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(8,6,24,.62) 0%, rgba(8,6,24,.18) 32%, rgba(8,6,24,.22) 62%, rgba(8,6,24,.7) 100%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0"
        style={{ background: "radial-gradient(ellipse 75% 70% at 50% 52%, rgba(0,0,0,0) 55%, rgba(3,2,12,.72) 100%)" }}
      />

      <h1
        className={`relative shrink-0 px-4 pt-[max(1.25rem,4vh)] text-center text-[clamp(1.05rem,3.4vw,2.6rem)] uppercase leading-tight tracking-[0.28em] text-[#f3ecff] ${heading}`}
        style={{
          textShadow:
            "0 0 18px rgba(170,180,255,.55), 0 0 42px rgba(120,130,255,.28), 0 2px 4px rgba(0,0,0,.8)",
        }}
      >
        The souls have gathered
      </h1>

      {/* The poster: the grid area is a size container, so the card width
          follows the space left under the heading. */}
      <div className="relative min-h-0 flex-1 px-[4vw] pb-[max(1.25rem,5vh)] pt-[max(1rem,3vh)] [container-type:size]">
        {ready && (
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{ ["--card-w" as string]: cardW }}
          >
            <ol
              className="grid list-none"
              style={{
                gridTemplateColumns: `repeat(${cols}, var(--card-w))`,
                gap: `calc(var(--card-w) * ${GAP})`,
              }}
            >
              {seated.map((p) => {
                const c = p.user_id ? cosmetics?.[p.user_id] : undefined;
                return (
                  <li key={p.id}>
                    <PlayerIdentityCard
                      name={p.name}
                      character={characters[p.id] ?? null}
                      nameColor={c?.nameColor ?? null}
                      bannerColor={c?.bannerColor ?? null}
                      featuredBadges={c?.badges}
                    />
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
    </main>
  );
}

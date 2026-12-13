"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { GameColor } from "@/lib/gameColors";

// Names in the court are shown as small banners in each player's colour for
// this game (lib/gameColors — the same colours as Outreach), so you can tell
// at a glance who did what.
type Names = { nameOf: (id: string) => string; colorOf: (id: string) => GameColor | undefined };

const Ctx = createContext<Names>({ nameOf: () => "someone", colorOf: () => undefined });

export function CourtNamesProvider({ value, children }: { value: Names; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCourtNames() {
  return useContext(Ctx);
}

export function Name({ id, small = false, suffix }: { id: string | null | undefined; small?: boolean; suffix?: ReactNode }) {
  const { nameOf, colorOf } = useContext(Ctx);
  if (!id) return null;
  const c = colorOf(id);
  return (
    <span
      title={c?.label}
      className={
        "inline-flex max-w-full items-center gap-1 truncate rounded-md border border-black/15 font-semibold align-middle shadow-[0_0_0_1px_rgba(255,255,255,.16),0_1px_3px_rgba(0,0,0,.3)] " +
        (small ? "px-1.5 py-0 text-[11px] leading-5 " : "px-2 py-0.5 text-sm ") +
        (c?.lightText ? "text-white" : "text-[#1c140c]")
      }
      style={{ background: c?.background ?? "#e9dcb5" }}
    >
      <span className="truncate">{nameOf(id)}</span>
      {suffix}
    </span>
  );
}

// The court at night (2026-12-13, with the chalk courtroom as its background):
// what isn't paper is midnight blue — the board, the desk, the dock and the
// panels — with thin gold edges and cream text, like the Market's stall. The
// posters and the proof stay sheets of pale beige paper, in midnight ink.
export const NIGHT = {
  panel: "linear-gradient(165deg, rgba(45,43,88,.96) 0%, rgba(30,29,66,.96) 55%, rgba(20,19,46,.97) 100%)",
  plank: "#2a2858",
  seam: "#1a1939",
  edge: "#121130",
  // The worn top edge of a plank or rail, where the light catches it.
  lit: "#55529c",
  gold: "rgba(227,181,16,.45)",
};
export const INK = "#1c1a36";
// A line of text straight on the background: a dark slip behind it, so the
// drawing's chalk lines don't run through the words.
export const SLIP = "mx-auto w-fit max-w-full rounded-2xl bg-[#0b0926]/85 px-4 py-1.5 text-center text-cream";

// The same for a whole header (title, clock, steps): a soft pool of night
// behind it. Put it first inside a `relative isolate` box.
export function NightPool() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -inset-y-4 inset-x-0 -z-10"
      style={{
        background:
          "radial-gradient(ellipse 50% 60% at 50% 50%, rgba(8,5,32,.92) 0%, rgba(8,5,32,.82) 55%, rgba(8,5,32,0) 100%)",
      }}
    />
  );
}

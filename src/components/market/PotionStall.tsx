"use client";

import { forwardRef, type CSSProperties, type ReactNode } from "react";
import { heading } from "@/components/ui/royal";
import { potionArt } from "./PotionBottle";

// The Market as a stall: a striped awning, a lantern-lit back wall, the
// merchant behind the counter with his speech bubble, and shelves of bottles
// with a price tag and a Buy button under each. Presentation only — the
// buying, the target picker and the prison release live in Store.tsx.
//
// Night colours (2026-12-10), to sit on the artist's night potion stall
// (market-stall-bg): midnight blue like the hub's night panels
// (nightPanelStyle) with thin gold edges, cream text; only the lanterns stay
// warm. (It was plum-and-bone stripes on brown wood with bone tags.)
//
// On a PC (xl, 1280 px+) the stall is wide and low so the whole Market fits
// on one screen (2026-12-10, Matthijs: "on pc you dont have to scroll in the
// potion phase anymore"): the merchant stands in a column on the left with
// his bubble under him and the three shelves of three beside him (3×3 again
// since 2026-12-13). The bottles and the merchant grow with the window's
// height (--bottle, --merchant), and a tag is one low row: name and price
// beside the button. Store.tsx puts the rest in a side column.

const C = {
  stripeA: "#34316a",
  stripeB: "#1c1b40",
  edge: "rgba(227,181,16,.4)",
  sign: "#14132e",
  wall: "rgba(22,21,48,.8)",
  seam: "rgba(255,255,255,.035)",
  plank: "#2a2858",
  plankTop: "#46438a",
  plankEdge: "#121130",
  panel: "linear-gradient(170deg, #2d2b58 0%, #1e1d42 100%)",
  bubble: "#1e1d42",
  glow: "255,207,122",
  brass: "#c9a043",
};

// PC sizes that follow the window's height. What isn't a bottle takes about
// 26rem: the top bar, the awning, the counter, and each shelf's plank + tag.
const PC_SIZES = {
  "--bottle": "clamp(4rem, calc((100dvh - 26.5rem) / 3), 11.5rem)",
  "--merchant": "clamp(8.5rem, 25dvh, 15rem)",
} as CSSProperties;

export function StallFrame({
  top,
  children,
  counter,
}: {
  // The merchant + his bubble, under the awning.
  top: ReactNode;
  // The shelves.
  children: ReactNode;
  // The counter's front (Soul Energy on hand).
  counter: ReactNode;
}) {
  return (
    <div className="relative mx-auto w-full max-w-3xl xl:max-w-none" style={PC_SIZES}>
      {/* The awning: two blues in stripes, scalloped edge, the stall's sign. */}
      <div className="relative z-10">
        <div
          className="h-10 rounded-t-xl border-x-2 border-t-2 shadow-[0_6px_14px_rgba(0,0,0,.45)] sm:h-12"
          style={{
            borderColor: C.edge,
            background: `repeating-linear-gradient(90deg, ${C.stripeA} 0 28px, ${C.stripeB} 28px 56px)`,
          }}
        />
        <div
          aria-hidden
          className="h-[14px]"
          style={{
            background: `radial-gradient(circle at 14px 0, ${C.stripeA} 13px, transparent 13.5px) 0 0 / 56px 14px repeat-x, radial-gradient(circle at 42px 0, ${C.stripeB} 13px, transparent 13.5px) 0 0 / 56px 14px repeat-x`,
            filter: "drop-shadow(0 3px 2px rgba(0,0,0,.35))",
          }}
        />
        <div className="absolute left-1/2 top-1.5 -translate-x-1/2 sm:top-2">
          <span
            className={`block rounded-md border px-4 py-0.5 text-sm font-semibold tracking-[0.06em] text-gold shadow-[0_3px_8px_rgba(0,0,0,.45)] sm:text-base ${heading}`}
            style={{ background: C.sign, borderColor: "rgba(227,181,16,.7)" }}
          >
            Potions
          </span>
        </div>
      </div>

      {/* The back wall and the shelves. */}
      <div
        className="relative -mt-[14px] overflow-hidden border-x-2 px-2 pb-3 pt-6 sm:px-5"
        style={{
          borderColor: C.edge,
          // Night glass: the stall in the picture shows faintly through.
          background: `radial-gradient(ellipse 45% 32% at 12% 6%, rgba(${C.glow},.16), transparent 70%), radial-gradient(ellipse 45% 32% at 88% 6%, rgba(${C.glow},.16), transparent 70%), repeating-linear-gradient(90deg, transparent 0 46px, ${C.seam} 46px 48px), linear-gradient(${C.wall}, ${C.wall})`,
          backdropFilter: "blur(6px)",
          WebkitBackdropFilter: "blur(6px)",
        }}
      >
        <Lantern className="left-2 sm:left-4" />
        <Lantern className="right-2 sm:right-4" />
        <div className="xl:grid xl:grid-cols-[16rem_minmax(0,1fr)] xl:items-start xl:gap-6 2xl:grid-cols-[19rem_minmax(0,1fr)] 2xl:gap-10">
          {top}
          <div className="mt-3 flex flex-col gap-1 xl:mt-0 xl:gap-0 xl:pr-3 xl:pt-0">{children}</div>
        </div>
      </div>

      {/* The counter. */}
      <div
        className="relative rounded-b-xl border-2 border-t-0 px-4 py-3 text-center shadow-[0_10px_24px_rgba(0,0,0,.5)]"
        style={{
          borderColor: C.edge,
          background: `linear-gradient(180deg, ${C.plankTop} 0 4px, transparent 4px), ${C.panel}`,
        }}
      >
        {counter}
      </div>
    </div>
  );
}

function Lantern({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 40"
      className={`pointer-events-none absolute top-0 h-9 w-6 ${className}`}
      aria-hidden
      focusable="false"
    >
      <path d="M12 0 V7" stroke="#1a1009" strokeWidth="1.5" />
      <rect x="6" y="7" width="12" height="3" rx="1" fill={C.brass} />
      <path d="M7 10 H17 L19 30 H5 Z" fill={`rgba(${C.glow},.85)`} stroke={C.brass} strokeWidth="1.6" />
      <path d="M12 12 V28" stroke={C.brass} strokeWidth="1" opacity="0.7" />
      <rect x="5" y="30" width="14" height="3" rx="1" fill={C.brass} />
    </svg>
  );
}

// One shelf: three bottles standing on a plank, lit from behind by the
// lanterns, their price tags and Buy buttons hanging below it.
export function ShelfRow({ bottles, tags }: { bottles: ReactNode[]; tags: ReactNode[] }) {
  return (
    <div>
      <div className="grid grid-cols-3 items-end gap-1 sm:gap-3">
        {bottles.map((b, i) => (
          <div
            key={i}
            className="flex justify-center"
            style={{ background: `radial-gradient(ellipse 48% 66% at 50% 56%, rgba(${C.glow},.24), transparent 74%)` }}
          >
            {b}
          </div>
        ))}
      </div>
      <div
        aria-hidden
        className="relative h-3 rounded-sm shadow-[0_5px_8px_rgba(0,0,0,.55)]"
        style={{
          background: `linear-gradient(180deg, ${C.plankTop} 0 35%, ${C.plank} 35%)`,
          boxShadow: `inset 0 -2px 0 ${C.plankEdge}, 0 5px 8px rgba(0,0,0,.55)`,
        }}
      />
      <div className="grid grid-cols-3 gap-1 pb-3 pt-1.5 sm:gap-3 xl:pb-1.5 xl:pt-0">
        {tags.map((t, i) => (
          <div key={i}>{t}</div>
        ))}
      </div>
    </div>
  );
}

// The tag under a bottle (night blue): its name and price, then its button
// (beside them on a PC, so the shelves stay low).
export function PriceTag({
  name,
  price,
  dim = false,
  children,
}: {
  name: string;
  price: ReactNode;
  dim?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center">
      <span aria-hidden className="h-2 w-px" style={{ background: C.brass }} />
      <div
        className={
          "w-full max-w-[9rem] rounded-md border px-1 pb-1.5 pt-1 text-center text-cream shadow-[0_3px_8px_rgba(0,0,0,.45)] sm:px-1.5 xl:flex xl:max-w-[14.5rem] xl:items-center xl:justify-between xl:gap-2 xl:px-2 xl:py-1 xl:text-left " +
          (dim ? "opacity-60" : "")
        }
        style={{ background: C.panel, borderColor: "rgba(227,181,16,.35)" }}
      >
        <div className="min-w-0">
          <p className={`text-[11px] font-semibold leading-tight tracking-[-0.02em] sm:text-[13px] sm:tracking-normal xl:text-xs 2xl:text-[13px] ${heading}`}>
            {name}
          </p>
          <p className="mt-0.5 text-xs font-semibold xl:mt-0">{price}</p>
        </div>
        <div className="mt-1.5 xl:mt-0 xl:w-[4.25rem] xl:shrink-0 xl:text-center">{children}</div>
      </div>
    </div>
  );
}

// The merchant, behind the counter (the artist's drawing since 2026-12-13). A
// button: tapping him is how you get someone out of the dungeon. A brass key badge shows how many are in there.
export const Merchant = forwardRef<
  HTMLButtonElement,
  { onClick: () => void; prisoners: number; active: boolean }
>(function Merchant({ onClick, prisoners, active }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label={
        prisoners > 0
          ? `The merchant: free someone from prison (${prisoners} in the dungeon)`
          : "The merchant: free someone from prison"
      }
      aria-pressed={active}
      className="group relative shrink-0 cursor-pointer rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
    >
      <span
        className={
          "block transition-transform duration-200 motion-safe:group-hover:-translate-y-1 " +
          (active ? "drop-shadow-[0_0_12px_rgba(255,207,122,.6)]" : "")
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={potionArt("merchant")}
          alt=""
          width={310}
          height={395}
          draggable={false}
          className="block h-28 w-auto max-w-none select-none sm:h-36 xl:h-[var(--merchant)]"
        />
      </span>
      {/* The counter's top edge in front of him. */}
      <span
        aria-hidden
        className="absolute -bottom-1 left-1/2 h-3 w-[120%] -translate-x-1/2 rounded-sm"
        style={{ background: `linear-gradient(180deg, ${C.plankTop}, ${C.plank})`, boxShadow: "0 3px 6px rgba(0,0,0,.5)" }}
      />
      {prisoners > 0 && (
        <span
          className="absolute -right-2 top-1 flex items-center gap-0.5 rounded-full border-2 px-1.5 py-0.5 text-xs font-bold text-[#14132e] shadow-[0_2px_6px_rgba(0,0,0,.5)]"
          style={{ background: C.brass, borderColor: C.plankEdge }}
        >
          <KeyIcon />
          {prisoners}
        </span>
      )}
    </button>
  );
});

function KeyIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden focusable="false">
      <circle cx="5" cy="5" r="3.2" fill="none" stroke="#14132e" strokeWidth="1.8" />
      <path d="M7.3 7.3 L14 14 M11 11 L12.8 9.2 M12.6 12.6 L14.2 11" stroke="#14132e" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

// The merchant's speech bubble, its tail pointing back at him.
export const Bubble = forwardRef<HTMLDivElement, { children: ReactNode }>(function Bubble(
  { children },
  ref
) {
  return (
    <div
      ref={ref}
      role="status"
      aria-live="polite"
      className="relative min-w-0 flex-1 self-center rounded-2xl border px-3 py-2.5 text-sm text-cream shadow-[0_4px_12px_rgba(0,0,0,.45)] xl:w-full xl:flex-none xl:self-stretch"
      style={{ background: C.bubble, borderColor: "rgba(227,181,16,.45)" }}
    >
      <span
        aria-hidden
        // Points at the merchant: left of the bubble, or up at him on a PC.
        className="absolute -left-[7px] top-6 h-3 w-3 rotate-45 border-b border-l xl:-top-[7px] xl:left-1/2 xl:-ml-1.5 xl:rotate-[135deg]"
        style={{ background: C.bubble, borderColor: "rgba(227,181,16,.45)" }}
      />
      {/* On a PC a long answer (who to target, the prisoners) scrolls inside
          the bubble, so the stall keeps its height; a taller window gives it
          more room. */}
      <div className="relative [scrollbar-color:rgba(227,181,16,.45)_transparent] [scrollbar-width:thin] xl:max-h-[clamp(9rem,calc(68dvh-15rem),26rem)] xl:overflow-y-auto xl:pr-1">{children}</div>
    </div>
  );
});

"use client";

// Using your ability shows YOU your role: its whole card drawing, on a screen
// in the drawing's own background colour, with the role's quote beside it
// (under it on a phone), until you click. Roles whose card isn't the artist's yet
// show only the quote. (2026-12-18, Matthijs: "remove the
// animation when you kill someone and replace it with that you see an image of
// the role that youre playing (full character)", then "delete the animation for
// all roles and do the same thing for them"). It says nothing about whether the
// ability worked; notices and the result screens do that.
//
// `await useRolePortrait()(roleId)` resolves once it's clicked away. The
// provider wraps the room page; outside it (and for unknown roles) nothing
// happens. Colours and quotes: lib/rolePortraits.ts.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { heading } from "@/components/ui/royal";
import { ROLE_PORTRAITS } from "@/lib/rolePortraits";
import { getRole } from "@/lib/roles";

const FADE_MS = 350;

type ShowRole = (roleId: string | null | undefined) => Promise<void>;
type Entry = { id: number; role: string; resolve: () => void };

const NOOP: ShowRole = () => Promise.resolve();
const RolePortraitContext = createContext<ShowRole>(NOOP);

export function useRolePortrait(): ShowRole {
  return useContext(RolePortraitContext);
}

export function RolePortraitProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Entry[]>([]);
  const idRef = useRef(0);

  // The imprisonment scene (ImprisonReveal) draws its text on a canvas in the
  // literal 'Cinzel'; the app self-hosts it under a hashed next/font name, so
  // link the CDN face once, well before anyone is jailed.
  useEffect(() => {
    if (document.querySelector("link[data-vv-cinzel]")) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&display=swap";
    link.setAttribute("data-vv-cinzel", "");
    document.head.appendChild(link);
  }, []);

  const show = useCallback<ShowRole>((roleId) => {
    if (!roleId || !ROLE_PORTRAITS[roleId]) return Promise.resolve();
    return new Promise<void>((resolve) => {
      const id = ++idRef.current;
      setQueue((q) => [...q, { id, role: roleId, resolve }]);
    });
  }, []);

  const current = queue[0];
  function done() {
    current?.resolve();
    setQueue((q) => q.slice(1));
  }

  return (
    <RolePortraitContext.Provider value={show}>
      {children}
      {current && <PortraitScreen key={current.id} role={current.role} onDone={done} />}
    </RolePortraitContext.Provider>
  );
}

function PortraitScreen({ role, onDone }: { role: string; onDone: () => void }) {
  const { paper, noArt, quote } = ROLE_PORTRAITS[role];
  // With a quote the drawing and the text share the screen; without one the
  // drawing has it to itself; without a drawing the quote stands alone.
  const split = !!quote && !noArt;
  const [shown, setShown] = useState(false);
  const leaving = useRef(false);

  const open = useCallback(() => {
    if (!leaving.current) setShown(true);
  }, []);
  // Never wait long on the picture: without it the screen still opens (and can
  // be clicked away).
  useEffect(() => {
    const t = setTimeout(open, noArt ? 20 : 1200);
    return () => clearTimeout(t);
  }, [open, noArt]);

  function leave() {
    if (leaving.current) return;
    leaving.current = true;
    setShown(false);
    setTimeout(onDone, FADE_MS);
  }

  return (
    <button
      type="button"
      autoFocus
      onClick={leave}
      className={`fixed inset-0 z-[140] flex cursor-pointer flex-col overflow-hidden text-center outline-none transition-opacity ${
        split ? "landscape:flex-row" : noArt ? "items-center justify-center" : ""
      }`}
      style={{ background: paper, opacity: shown ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
    >
      {!noArt && (
        <span className={`relative block min-h-0 flex-1 ${split ? "landscape:h-full landscape:flex-[3]" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={(el) => {
              if (el?.complete) open(); // already cached: onLoad may not fire
            }}
            src={`/cards/${role}.png`}
            alt={getRole(role)?.name ?? ""}
            draggable={false}
            onLoad={open}
            onError={open}
            className="absolute inset-0 h-full w-full select-none object-contain"
          />
        </span>
      )}
      <span
        className={`relative flex flex-col items-center justify-center gap-5 px-7 pb-[calc(env(safe-area-inset-bottom,0px)+1.5rem)] pt-2 ${
          split ? "landscape:h-full landscape:flex-[2] landscape:px-8 landscape:py-8" : ""
        }`}
      >
        {/* Dark behind the text, so it reads on every paper colour, fading out
            over the drawing's empty edge. */}
        {!noArt && (
          <span
            aria-hidden
            className={
              split
                ? "absolute inset-x-0 -top-20 bottom-0 bg-[linear-gradient(to_top,rgba(5,4,3,.94)_0%,rgba(5,4,3,.84)_calc(100%-6rem),rgba(5,4,3,0)_100%)] landscape:inset-y-0 landscape:-left-[40%] landscape:right-0 landscape:top-0 landscape:bg-[linear-gradient(to_left,rgba(5,4,3,.94)_0%,rgba(5,4,3,.84)_66%,rgba(5,4,3,0)_100%)]"
                : "absolute inset-x-0 -top-6 bottom-0 bg-[linear-gradient(to_top,rgba(5,4,3,.85),rgba(5,4,3,0))]"
            }
          />
        )}
        {quote && (
          <span
            className={`relative block italic leading-relaxed text-cream ${heading} ${
              noArt ? "max-w-3xl text-[clamp(17px,1.5vw+10px,32px)]" : "max-w-xl text-[clamp(13px,1.1vw+9px,21px)]"
            }`}
            style={{ textShadow: "0 2px 14px rgba(0,0,0,.95)" }}
          >
            &ldquo;{quote}&rdquo;
          </span>
        )}
        <span
          className={`relative block text-xs uppercase tracking-[0.22em] text-cream/85 ${heading}`}
          style={{ textShadow: "0 1px 6px rgba(0,0,0,.9)" }}
        >
          Click to continue
        </span>
      </span>
    </button>
  );
}

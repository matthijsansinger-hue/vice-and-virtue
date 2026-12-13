"use client";

// The opening of a phase (2026-12-02 — replaces the canvas stingers Classified
// Whisper / Black Market / Council Vote). On entry to a mapped phase everyone
// sees that phase's own background with its lines of text; the text fades away,
// then this layer fades and the phase's screen — on the same background — is
// simply there. Tap to skip.
//
// Keyed by `phase:day`, so realtime re-renders don't replay it, and the phase
// the player mounts into is skipped (a reload mid-phase doesn't replay it).
// The phase's timer keeps running underneath, as it did under the old clips.

import { useCallback, useEffect, useRef, useState } from "react";
import { heading } from "@/components/ui/royal";
import type { Room } from "@/lib/types";

type Intro = {
  bg: string; // the phase screen's background class (globals.css)
  lines: string[]; // the stinger's own lines
  accent: number; // the line set larger, in gold
};

// Same backgrounds as the phase screens (Outreach.tsx, Store.tsx,
// Consultation.tsx / court/Court.tsx), so the hand-over is seamless.
const INTROS: Record<string, Intro> = {
  outreach: { bg: "outreach-whisper-bg", lines: ["Talk in secret.", "Lie.", "Test loyalties."], accent: 1 },
  store: { bg: "market-stall-bg", lines: ["Buy potions.", "Change the outcome."], accent: 1 },
  consultation: { bg: "consultation-council-bg", lines: ["Expose the enemy.", "Vote to imprison."], accent: 1 },
};

// Timeline (ms from entry).
const LINE_IN = 250; // first line starts fading in
const LINE_STEP = 380; // stagger between lines
const TEXT_OUT = 2900; // the text fades away
const LAYER_OUT = 3450; // then the layer itself fades, revealing the UI
const FADE_MS = 500;

type Stage = "text" | "textOut" | "layerOut";

export function PhaseIntro({ room }: { room: Room }) {
  const key = `${room.phase}:${room.day}`;
  // The phase we mounted into never gets an intro (no replay on reload).
  const [mountKey] = useState(key);
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const done = useCallback(() => setDoneKey(key), [key]);

  // Moving on to any other phase drops a still-running intro (new key).
  if (key === mountKey || key === doneKey) return null;
  if (afterCastleEntry(room)) return <FromBlack key={key} onDone={done} />;
  const def = INTROS[room.phase];
  if (!def) return null;
  return <IntroLayer key={key} def={def} onDone={done} />;
}

// The castle entry (LoreIntro.tsx) ends on black; the screen right after it
// fades in from that black: the role reveal ('random' deal) or, when players
// picked their own roles, the first role action.
function afterCastleEntry(room: Room): boolean {
  return (
    room.phase === "role_reveal" ||
    (room.phase === "role_action" && room.day === 1 && room.role_assign_mode === "choose")
  );
}

const FROM_BLACK_MS = 700;

function FromBlack({ onDone }: { onDone: () => void }) {
  const [lifted, setLifted] = useState(false);
  useEffect(() => {
    const a = setTimeout(() => setLifted(true), 60);
    const b = setTimeout(onDone, 60 + FROM_BLACK_MS);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [onDone]);
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[100] bg-black"
      style={{ opacity: lifted ? 0 : 1, transition: `opacity ${FROM_BLACK_MS}ms ease-out` }}
    />
  );
}

function IntroLayer({ def, onDone }: { def: Intro; onDone: () => void }) {
  const [shown, setShown] = useState(false); // lines faded in
  const [stage, setStage] = useState<Stage>("text");
  // Reduced motion: the lines fade but don't rise.
  const [still] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const leave = useCallback(
    (from: Stage) => {
      clear();
      const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
      if (from === "text") {
        setStage("textOut");
        at(FADE_MS, () => setStage("layerOut"));
        at(FADE_MS * 2, onDone);
      } else {
        setStage("layerOut");
        at(FADE_MS, onDone);
      }
    },
    [onDone],
  );

  useEffect(() => {
    const at = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    at(30, () => setShown(true));
    at(TEXT_OUT, () => setStage("textOut"));
    at(LAYER_OUT, () => setStage("layerOut"));
    at(LAYER_OUT + FADE_MS, onDone);
    return clear;
  }, [onDone]);

  const textVisible = shown && stage === "text";
  return (
    <div
      className={`${def.bg} fixed inset-0 z-[100] flex cursor-pointer items-center justify-center px-6`}
      style={{ opacity: stage === "layerOut" ? 0 : 1, transition: `opacity ${FADE_MS}ms ease` }}
      onClick={() => stage !== "layerOut" && leave(stage)}
      role="presentation"
    >
      {/* A soft dark pool behind the lines, so cream + gold read on every
          background (the chalk lines run behind them), like the old clips. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 60% 34% at 50% 50%, rgba(10,8,5,.66), rgba(10,8,5,.34) 65%, rgba(10,8,5,0) 100%)",
          opacity: textVisible ? 1 : 0,
          transition: `opacity ${FADE_MS}ms ease`,
        }}
      />
      <div className="relative flex flex-col items-center gap-2 text-center sm:gap-3" aria-live="polite">
        {def.lines.map((line, i) => {
          const accent = i === def.accent;
          return (
            <p
              key={line}
              className={`${heading} ${
                accent
                  ? "text-4xl font-bold tracking-wide text-gold sm:text-6xl"
                  : "text-3xl font-semibold tracking-wide text-cream sm:text-5xl"
              }`}
              style={{
                opacity: textVisible ? 1 : 0,
                transform: textVisible || still ? "translateY(0)" : "translateY(12px)",
                transition: `opacity ${FADE_MS}ms ease, transform 600ms ease-out`,
                // Stagger the entrance only; leaving is all at once.
                transitionDelay: stage === "text" ? `${LINE_IN + i * LINE_STEP - 30}ms` : "0ms",
                textShadow: accent
                  ? "0 2px 16px rgba(0,0,0,.9), 0 0 26px rgba(227,181,16,.4)"
                  : "0 2px 16px rgba(0,0,0,.9)",
              }}
            >
              {line}
            </p>
          );
        })}
      </div>
    </div>
  );
}

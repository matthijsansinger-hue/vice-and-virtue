"use client";

import { useState } from "react";
import { hasSeenTip, markTipSeen } from "@/lib/tips";
import { SoulEnergyText } from "@/components/ui/royal";

// A small, dismissible "first-time tip" banner shown once per phase
// (remembered in localStorage). Non-blocking — it sits at the top of the
// phase content and never gates the timer or any action. `night`: dark blue
// instead of brown, for screens on a night picture (the Market).
export function PhaseTip({ id, text, night = false }: { id: string; text: string; night?: boolean }) {
  const [hidden, setHidden] = useState(() => hasSeenTip(id));
  if (hidden) return null;

  return (
    <div
      className={
        "mb-4 w-full rounded-lg border border-gold/60 p-3 text-left text-cream shadow-lg backdrop-blur " +
        (night ? "bg-[#1e1d42]/90" : "bg-home-bg/90")
      }
    >
      <p className="text-[10px] font-semibold uppercase tracking-widest text-gold">
        First-time tip
      </p>
      <p className="mt-1 text-xs leading-relaxed text-cream/90"><SoulEnergyText>{text}</SoulEnergyText></p>
      <button
        onClick={() => {
          markTipSeen(id);
          setHidden(true);
        }}
        className="mt-2 rounded-lg bg-gold px-3 py-1 text-xs font-semibold text-home-bg transition-opacity hover:opacity-90"
      >
        Got it
      </button>
    </div>
  );
}

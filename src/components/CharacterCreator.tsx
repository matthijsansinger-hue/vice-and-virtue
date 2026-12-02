"use client";

// The character picker. Since 2026-12-02 there's no customisation: you are the
// hand-drawn boy or the girl, and that's the whole choice. The pick is stored as
// `gender` on profiles.appearance (the other CharacterConfig fields stay for
// old rows + the drawn NPCs, but nothing reads them for players). Every change
// bubbles up via onChange; the parent persists it (saveCharacter).

import { useState } from "react";
import { IconCheck } from "@tabler/icons-react";
import { CharacterAvatar } from "./CharacterAvatar";
import {
  DEFAULT_CHARACTER,
  normalizeCharacter,
  type CharacterConfig,
  type Gender,
} from "@/lib/character";

const CHOICES: { id: Gender; label: string }[] = [
  { id: "male", label: "Boy" },
  { id: "female", label: "Girl" },
];

export function CharacterCreator({
  character,
  onChange,
}: {
  character: CharacterConfig | null;
  onChange: (c: CharacterConfig) => void;
}) {
  const [cfg, setCfg] = useState<CharacterConfig>(() =>
    normalizeCharacter(character ?? DEFAULT_CHARACTER)
  );

  function pick(gender: Gender) {
    if (gender === cfg.gender) return;
    const next = { ...cfg, gender };
    setCfg(next);
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-cream/60">
        Pick who you play as. It shows on your profile, your party and next to your name in games.
      </p>
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Your character">
        {CHOICES.map((c) => {
          const selected = cfg.gender === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => pick(c.id)}
              className={
                "group flex flex-col items-center gap-2 rounded-2xl p-2 transition-[background-color,box-shadow,opacity] " +
                (selected
                  ? "bg-gold/10 shadow-[0_0_0_2px_var(--color-gold),0_0_18px_rgba(227,181,16,.35)]"
                  : "opacity-70 hover:bg-cream/5 hover:opacity-100")
              }
            >
              <span className="relative block w-full max-w-[10rem]">
                <CharacterAvatar
                  character={{ ...cfg, gender: c.id }}
                  initials=""
                  variant="full"
                  className="aspect-[2/3] w-full"
                />
                {selected && (
                  <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-home-bg bg-gold text-home-bg shadow">
                    <IconCheck size={16} stroke={3} aria-hidden />
                  </span>
                )}
              </span>
              <span className={`text-base font-semibold ${selected ? "text-gold" : "text-cream/80"}`}>
                {c.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

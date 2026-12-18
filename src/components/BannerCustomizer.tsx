"use client";

// The banner customizer (2026-12-18; replaced ColorCustomizer + the colour
// shop). Two picks that together dress the name banner AND the avatar card:
//   Banner colour  — earned by account level (Earthen 10 … Divine 50)
//   Ornamentation  — earned by the highest rank ever reached (Earthen … Divine)
// A live preview shows the card + banner exactly as on "The souls have
// gathered". Tap an unlocked option to wear it; tap a locked one to preview
// it (the requirement shows under it). Nothing here can be bought.

import { useState, type CSSProperties, type ReactNode } from "react";
import { IconCheck, IconLock } from "@tabler/icons-react";
import { PlayerIdentityCard } from "./PlayerIdentityCard";
import { NameBanner } from "./cosmetics/NameBanner";
import { BANNER_MIN, frameUrl } from "@/lib/frames";
import {
  BANNER_COLOR_UNLOCK,
  COLOR_TIER_LABEL,
  COLOR_TIER_ORDER,
  BANNER_FILL,
  bannerFill,
  unlockedBannerTiers,
  type ColorTier,
} from "@/lib/levelColors";
import {
  ORNAMENT_LABEL,
  ORNAMENT_ORDER,
  unlockedOrnaments,
  type OrnamentTier,
} from "@/lib/ornaments";
import { PLACEMENT_GAMES, tierName } from "@/lib/ranked";
import type { CharacterConfig } from "@/lib/character";

type Choice<T> = T | null; // null = default colour / no ornament

export function BannerCustomizer({
  username,
  character,
  featured,
  level,
  peakTier,
  bannerColor,
  ornament,
  onColor,
  onOrnament,
}: {
  username: string;
  character: CharacterConfig | null;
  featured: string[];
  level: number;
  peakTier: number | null | undefined; // undefined = still loading
  bannerColor: Choice<ColorTier>;
  ornament: Choice<OrnamentTier>;
  onColor: (tier: Choice<ColorTier>) => Promise<boolean>;
  onOrnament: (tier: Choice<OrnamentTier>) => Promise<boolean>;
}) {
  const colorsOpen = unlockedBannerTiers(level);
  const ornamentsOpen = unlockedOrnaments(peakTier ?? null);
  // A locked option being looked at (not worn).
  const [preview, setPreview] = useState<{ color?: ColorTier; ornament?: OrnamentTier } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const shownColor = preview?.color ?? bannerColor;
  const shownOrnament = preview?.ornament ?? ornament;

  async function pickColor(tier: Choice<ColorTier>) {
    setError(null);
    if (tier && !colorsOpen.has(tier)) {
      setPreview((p) => ({ ...p, color: tier }));
      return;
    }
    setPreview((p) => (p ? { ...p, color: undefined } : p));
    if (tier === bannerColor) return;
    if (!(await onColor(tier))) setError("That colour didn't stick. Try again.");
  }

  async function pickOrnament(tier: Choice<OrnamentTier>) {
    setError(null);
    if (tier && !ornamentsOpen.has(tier)) {
      setPreview((p) => ({ ...p, ornament: tier }));
      return;
    }
    setPreview((p) => (p ? { ...p, ornament: undefined } : p));
    if (tier === ornament) return;
    if (!(await onOrnament(tier))) setError("That ornament didn't stick. Try again.");
  }

  const previewing = !!(preview?.color || preview?.ornament);
  const lockedNote = [
    preview?.color && `${COLOR_TIER_LABEL[preview.color]} colour: level ${BANNER_COLOR_UNLOCK[preview.color]}`,
    preview?.ornament && `${ORNAMENT_LABEL[preview.ornament]} ornament: reach ${ORNAMENT_LABEL[preview.ornament]} rank`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col gap-5 md:flex-row md:items-start md:gap-6">
      {/* Live preview — as on "The souls have gathered". */}
      <div className="flex shrink-0 flex-col items-center gap-2 md:w-60">
        <div
          className="flex w-full justify-center rounded-xl border border-gold/20 bg-[#100f26]/80 px-4 py-3"
          style={{ ["--card-w" as string]: "clamp(170px, 50vw, 206px)" } as CSSProperties}
        >
          <PlayerIdentityCard
            name={username}
            character={character}
            bannerColor={shownColor}
            ornament={shownOrnament}
            featuredBadges={featured}
          />
        </div>
        <p className="min-h-[2.5rem] text-center text-xs text-cream/60" aria-live="polite">
          {previewing ? (
            <>
              <span className="font-semibold text-gold">Preview</span> — {lockedNote}.{" "}
              <button type="button" onClick={() => setPreview(null)} className="text-cream underline underline-offset-2">
                Show mine
              </button>
            </>
          ) : (
            "Your banner and avatar card wear the same colour and ornament."
          )}
        </p>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-5">
        {error && <p className="rounded-lg border border-red-400/40 bg-red-900/20 px-3 py-2 text-sm text-red-200">{error}</p>}

        <section aria-labelledby="bc-colour">
          <h3 id="bc-colour" className="text-base font-semibold text-gold">
            Banner colour
          </h3>
          <p className="text-xs text-cream/55">Earned by account level — you&rsquo;re level {level}.</p>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6 md:grid-cols-3 lg:grid-cols-6">
            <Option
              label="Default"
              state={bannerColor === null ? "equipped" : "open"}
              looking={false}
              onClick={() => pickColor(null)}
              swatch={<Swatch color={null} />}
            />
            {COLOR_TIER_ORDER.map((t) => (
              <Option
                key={t}
                label={COLOR_TIER_LABEL[t]}
                state={bannerColor === t ? "equipped" : colorsOpen.has(t) ? "open" : "locked"}
                need={`Level ${BANNER_COLOR_UNLOCK[t]}`}
                looking={preview?.color === t}
                onClick={() => pickColor(t)}
                swatch={<Swatch color={t} />}
              />
            ))}
          </div>
        </section>

        <section aria-labelledby="bc-ornament">
          <h3 id="bc-ornament" className="text-base font-semibold text-gold">
            Ornamentation
          </h3>
          <p className="text-xs text-cream/55">
            {peakTier === undefined
              ? "Earned by your highest rank…"
              : peakTier === null
                ? `Earned by your highest rank ever. Play your ${PLACEMENT_GAMES} ranked placement games to earn your first.`
                : `Earned by your highest rank ever — you reached ${tierName(peakTier)}. It's yours for good.`}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Option
              label="None"
              state={ornament === null ? "equipped" : "open"}
              looking={false}
              onClick={() => pickOrnament(null)}
              swatch={<MiniBanner color={shownColor} ornament={null} />}
            />
            {ORNAMENT_ORDER.map((t) => (
              <Option
                key={t}
                label={ORNAMENT_LABEL[t]}
                state={ornament === t ? "equipped" : ornamentsOpen.has(t) ? "open" : "locked"}
                need={`${ORNAMENT_LABEL[t]} rank`}
                looking={preview?.ornament === t}
                onClick={() => pickOrnament(t)}
                swatch={<MiniBanner color={shownColor} ornament={t} />}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function Option({
  label,
  state,
  need,
  looking,
  onClick,
  swatch,
}: {
  label: string;
  state: "equipped" | "open" | "locked";
  need?: string;
  looking: boolean;
  onClick: () => void;
  swatch: ReactNode;
}) {
  const locked = state === "locked";
  const equipped = state === "equipped";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={equipped}
      aria-label={
        locked ? `${label}, locked: ${need}. Preview it.` : equipped ? `${label}, equipped` : `Equip ${label}`
      }
      className={
        "flex min-w-0 flex-col items-center gap-1.5 rounded-xl border px-1.5 pb-1.5 pt-2 text-center transition-colors " +
        (equipped
          ? "border-gold bg-gold/15 shadow-[0_0_10px_rgba(227,181,16,.3)]"
          : looking
            ? "border-dashed border-cream/60 bg-cream/10"
            : "border-gold/20 bg-black/20 hover:border-gold/50 hover:bg-gold/5")
      }
    >
      <span className={"block w-full " + (locked ? "opacity-60 grayscale-[35%]" : "")}>{swatch}</span>
      <span className="max-w-full truncate text-xs font-semibold text-cream">{label}</span>
      <span
        className={
          "flex items-center gap-0.5 text-[10px] leading-tight " +
          (equipped ? "text-gold" : locked ? "text-cream/55" : "text-cream/45")
        }
      >
        {equipped ? (
          <>
            <IconCheck size={11} aria-hidden /> Equipped
          </>
        ) : locked ? (
          // One inline run, so a two-line "Divine rank" wraps with its lock.
          <span className="text-center">
            <IconLock size={10} aria-hidden className="mr-0.5 inline-block align-[-1px]" />
            {need}
          </span>
        ) : (
          "Equip"
        )}
      </span>
    </button>
  );
}

// The colour itself: the middle of its painted fill.
function Swatch({ color }: { color: ColorTier | null }) {
  const id = bannerFill(color);
  return (
    <span
      className="mx-auto mt-0.5 block h-7 w-[84%] rounded-full shadow-[inset_0_0_0_1px_#2b211a,inset_0_0_0_3.5px_#d3a04c,inset_0_0_0_4.5px_#2b211a]"
      style={{ backgroundColor: BANNER_FILL[id], backgroundImage: frameUrl(`fill-${id}`), backgroundSize: "110px" }}
    />
  );
}

// A small banner wearing the ornament on the colour being shown.
function MiniBanner({ color, ornament }: { color: string | null; ornament: OrnamentTier | null }) {
  return (
    <span className="block [container-type:inline-size]">
      <NameBanner color={color} ornament={ornament} unit={`min(0.4px, calc(100cqw / ${BANNER_MIN}))`} className="w-full" />
    </span>
  );
}

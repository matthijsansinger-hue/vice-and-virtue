// The Market's bottles: the artist's drawing per potion (2026-12-13, replaced
// the SVG bottles), cut off their black sheet. All on the same 232×320 canvas
// at the sheet's own scale, standing on its bottom edge, so on a shelf they
// keep the sizes they were drawn at next to each other.

export type PotionId =
  | "kill"
  | "hospitalise"
  | "protect"
  | "camp_reveal"
  | "eye"
  | "vote_reveal"
  | "iron_will"
  | "comms"
  | "invisibility";

// Bump when the art files change.
const ART_V = 1;
export const potionArt = (id: PotionId | "merchant") => `/potions/${id}.webp?v=${ART_V}`;

// `className` sets the height; the width follows.
export function PotionBottle({ id, className = "h-20" }: { id: PotionId; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={potionArt(id)}
      alt=""
      width={232}
      height={320}
      draggable={false}
      className={`block w-auto max-w-none select-none ${className}`}
    />
  );
}

// The Vice / Virtue win art (2026-11-22; "VICE VICTORY" on blurred red,
// "VIRTUE VICTORY" on blurred blue-grey — the title is painted into the art).
// Shared by the victory screen (VictoryScreen.tsx) and, since 2026-12-05, the
// results screen after it (GameOver.tsx), which shows the same picture in the
// same framing behind a dark veil.
//   edge / mid — the art's own edge and centre colours, for the radial
//   gradient around the picture so it melts into any screen shape.
//   glow       — the button glow.
export const VICTORY_ART = {
  virtue: {
    src: "/virtue-victory.webp",
    alt: "Virtue victory",
    edge: "#223e4c",
    mid: "#3f6576",
    glow: "rgba(208,226,236,.5)",
  },
  vice: {
    src: "/vice-victory.webp",
    alt: "Vice victory",
    edge: "#6b1a10",
    mid: "#93321a",
    glow: "rgba(255,178,120,.45)",
  },
} as const;

// The soft oval mask both screens put on the picture.
export const VICTORY_MASK = "radial-gradient(ellipse 50% 50% at 50% 50%, #000 58%, transparent 100%)";

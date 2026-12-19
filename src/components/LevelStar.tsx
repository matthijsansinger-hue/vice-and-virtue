// The account level on the hand-drawn nine-pointed star (public/level-star.webp,
// Matthijs, 2026-12-19; its middle is the middle of the square picture): on
// every banner, the Play screen and the Outreach map. `size` is px, or any CSS
// length.
const ART_V = 1;

export function LevelStar({ level, size = 58 }: { level: number; size?: number | string }) {
  const digits = String(level).length;
  // Scale the number down a touch as it grows, relative to the 100-unit viewBox.
  const fontSize = digits >= 3 ? 29 : digits === 2 ? 38 : 44;
  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={`Level ${level}`}
      style={{ width: size, height: size, flexShrink: 0, filter: "drop-shadow(0 1px 2px rgba(0,0,0,.55))" }}
    >
      <image href={`/level-star.webp?v=${ART_V}`} width="100" height="100" />
      <text
        x="50"
        y="51"
        textAnchor="middle"
        dominantBaseline="central"
        fontWeight={800}
        fontSize={fontSize}
        fill="#3a281a"
        style={{ fontFamily: "var(--font-cinzel), serif" }}
      >
        {level}
      </text>
    </svg>
  );
}

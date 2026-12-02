// A role's disclaimer (RoleDef.disclaimer): a short in-world note set under the
// card text, wherever a role's card is shown — the role reveal, the top-bar
// role popup, the cast popup, How to play and the hub Roles tab. Only Wrath and
// Love have one so far (2026-12-02): why their conversions can't touch each other.

import type { RoleDef } from "@/lib/roles";

export function RoleDisclaimer({
  role,
  onLight = false,
  className = "",
}: {
  role: RoleDef;
  onLight?: boolean; // parchment card → dark ink
  className?: string;
}) {
  if (!role.disclaimer) return null;
  return (
    <p
      className={`text-xs italic leading-snug ${onLight ? "text-home-bg/70" : "text-cream/70"} ${className}`}
    >
      {role.disclaimer}
    </p>
  );
}

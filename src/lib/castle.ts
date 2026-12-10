// The castle map used by the interactive role actions. This file is the map's
// geometry and the placement of player tokens; the drawing is the artist's
// chalk floor plan (public/castle-map.webp, drawn under the tokens by
// components/castle/CastleMap.tsx). The Outreach courtyard (lib/courtyard.ts)
// is a second plan of the same kind.
//
// Coordinates are "map units" = pixels of the published picture, so a token
// at (x, y) sits on the drawing wherever the map is drawn and however big.
//
// Where a token lands carries information: imprisoned players stand in the
// Holding Cell or the Dungeons (the Court Cage once those are full),
// hospitalised players in the Infirmary, the dead (on maps that show them) lie
// in the Morgue (outside the walls once it's full), and everyone else is scattered
// at random over the other rooms. The scatter is seeded by the room, the day
// and the viewer, so it holds still through re-renders and refreshes but
// changes every day.

export type Rect = { x: number; y: number; w: number; h: number };

// "free" rooms take anyone who's free; the others are reserved: prison and
// hospital for those players, the morgue for the dead (nobody else).
export type RoomKind = "free" | "prison" | "hospital" | "morgue";

export type CastleRoom = {
  id: string;
  name: string;
  // How a sentence says someone is there: "in the Library", "on the Main
  // Balcony", "by the Well".
  where: string;
  kind: RoomKind;
  // Where a token's FACE (the avatar's centre) may land: the room's open
  // floor, kept clear of its walls; the name bar hangs below. Several rects
  // for rooms that aren't rectangular.
  spawn: Rect[];
  // Overflow (1): only used once the rooms of the same kind without a tier
  // have no clear spot left (the cells and the Morgue are small).
  tier?: number;
};

// A map the tokens can stand on: the castle (role actions) or the courtyard
// (Outreach — lib/courtyard.ts).
export type MapPlan = {
  // Size of the drawing in map units (= its pixels).
  w: number;
  h: number;
  // The drawing.
  src: string;
  rooms: CastleRoom[];
  // Parts of the drawing tokens keep off when they can: the lettered room
  // names, the fountain, the well.
  keepOff: Rect[];
  // The narrowest the map is drawn (CSS px). On a narrower screen it keeps
  // this width and pans sideways, so the names stay legible.
  minPx: number;
  // Token size relative to the drawing (1 = the castle's). A plan whose open
  // floor is a small part of the picture (the courtyard) uses smaller tokens.
  tokenScale?: number;
};

// ---- The castle ---------------------------------------------------------

// The artist's plan is 2000×1390; the published picture is cropped to the
// castle (x 20…1980, y 60…1340). Rooms below are written in the ORIGINAL
// drawing's pixels (easy to check against it) and shifted here.
const CROP = { x: 20, y: 60 };
const r = (x0: number, y0: number, x1: number, y1: number): Rect => ({
  x: x0 - CROP.x,
  y: y0 - CROP.y,
  w: x1 - x0,
  h: y1 - y0,
});

export const CASTLE_ROOMS: CastleRoom[] = [
  // North: the balcony over the Great Hall, the courtyard and its dungeons.
  { id: "balcony", name: "Main Balcony", where: "on the Main Balcony", kind: "free", spawn: [r(345, 130, 870, 275)] },
  {
    id: "hall",
    name: "Great Hall",
    where: "in the Great Hall",
    kind: "free",
    // The hall, its round west end (the throne), and the strip by the court
    // cage.
    spawn: [r(175, 315, 790, 585), r(100, 375, 175, 520), r(790, 405, 875, 590)],
  },
  {
    id: "courtyard",
    name: "Courtyard",
    where: "in the Courtyard",
    kind: "free",
    // (The first two rects keep clear of the wall's rounded north-east corner.)
    spawn: [r(1105, 120, 1610, 280), r(1610, 170, 1690, 280), r(1220, 280, 1690, 585)],
  },
  { id: "holding", name: "Holding Cell", where: "in the Holding Cell", kind: "prison", spawn: [r(960, 302, 1092, 428)] },
  // When the cells are full: the cage by the Great Hall, where the accused
  // stand trial.
  { id: "cage", name: "Court Cage", where: "in the Court Cage", kind: "prison", tier: 1, spawn: [r(808, 318, 872, 392)] },
  {
    id: "dungeons",
    name: "Dungeons",
    where: "in the Dungeons",
    kind: "prison",
    // The passage from the Great Hall, the stair down, and the three cells.
    spawn: [
      r(892, 302, 946, 532),
      r(1000, 442, 1094, 532),
      r(1110, 302, 1150, 370),
      r(1110, 378, 1194, 452),
      r(1110, 465, 1194, 532),
    ],
  },
  // The service wing.
  { id: "kitchen", name: "Kitchen", where: "in the Kitchen", kind: "free", spawn: [r(895, 580, 1095, 732)] },
  { id: "cellar", name: "Cellar", where: "in the Cellar", kind: "free", spawn: [r(1088, 582, 1262, 622)] },
  {
    id: "servant_chambers",
    name: "Servant Chambers",
    where: "in the Servant Chambers",
    kind: "free",
    spawn: [r(1112, 680, 1262, 892)],
  },
  {
    id: "servant_kitchen",
    name: "Servant Kitchen",
    where: "in the Servant Kitchen",
    kind: "free",
    spawn: [r(925, 782, 1095, 895)],
  },
  {
    id: "infirmary",
    name: "Infirmary",
    where: "in the Infirmary",
    kind: "hospital",
    spawn: [r(895, 925, 1095, 995), r(895, 995, 1040, 1095)],
  },
  { id: "morgue", name: "Morgue", where: "in the Morgue", kind: "morgue", spawn: [r(1115, 915, 1265, 1095)] },
  // When the Morgue is full the rest of the dead drift just outside the walls
  // (south and south-east), in the void the castle floats in.
  {
    id: "beyond",
    name: "Outside the walls",
    where: "outside the castle walls",
    kind: "morgue",
    tier: 1,
    spawn: [r(905, 1190, 1720, 1260), r(1720, 1060, 1930, 1260)],
  },
  // The west wing.
  { id: "library", name: "Library", where: "in the Library", kind: "free", spawn: [r(285, 652, 630, 795)] },
  { id: "bath", name: "Bathroom", where: "in the Bathroom", kind: "free", spawn: [r(330, 845, 458, 942)] },
  { id: "meeting", name: "Meeting Room", where: "in the Meeting Room", kind: "free", spawn: [r(475, 812, 632, 950)] },
  {
    id: "chambers",
    name: "Main Chambers",
    where: "in the Main Chambers",
    kind: "free",
    // The round room: its middle, the passage south, and the two alcoves
    // along the curved wall.
    spawn: [r(330, 962, 632, 1095), r(380, 1100, 462, 1280), r(190, 900, 300, 1045), r(205, 1110, 350, 1220)],
  },
  {
    id: "entrance",
    name: "Main Entrance",
    where: "at the Main Entrance",
    kind: "free",
    // The entrance hall and the round porch outside its doors.
    spawn: [r(650, 612, 878, 1095), r(685, 1110, 855, 1200)],
  },
  // The grounds.
  { id: "well", name: "Well", where: "by the Well", kind: "free", spawn: [r(1310, 615, 1458, 700)] },
  { id: "patch", name: "Vegetable Patch", where: "in the Vegetable Patch", kind: "free", spawn: [r(1310, 700, 1458, 950)] },
  { id: "stable", name: "Horse Stable", where: "in the Horse Stable", kind: "free", spawn: [r(1288, 968, 1462, 1102)] },
  {
    id: "rose_garden",
    name: "Rose Garden",
    where: "in the Rose Garden",
    kind: "free",
    spawn: [r(1512, 605, 1690, 958), r(1690, 605, 1928, 905)],
  },
];

export const CASTLE_PLAN: MapPlan = {
  w: 1960,
  h: 1280,
  src: "/castle-map.webp?v=1",
  rooms: CASTLE_ROOMS,
  keepOff: [
    // The lettering.
    r(398, 140, 662, 176), // MAIN BALCONY
    r(255, 425, 777, 460), // GREAT HALL / THRONE ROOM
    r(812, 305, 882, 350), // COURT CAGE
    r(978, 333, 1077, 383), // HOLDING CELL
    r(1238, 143, 1462, 176), // COURTYARD
    r(1222, 480, 1403, 508), // DUNGEONS
    r(905, 547, 1016, 571), // KITCHEN
    r(1140, 588, 1217, 607), // CELLAR
    r(1117, 686, 1213, 729), // SERVANT CHAMBERS
    r(898, 853, 987, 898), // SERVANT KITCHEN
    r(914, 985, 1042, 1012), // INFIRMARY
    r(1120, 925, 1220, 950), // MORGUE
    r(430, 718, 570, 748), // LIBRARY
    r(378, 848, 452, 902), // BATH ROOM
    r(530, 833, 636, 882), // MEETING ROOM
    r(353, 983, 542, 1062), // MAIN CHAMBERS
    r(678, 1028, 852, 1092), // MAIN ENTRANCE
    r(1376, 622, 1438, 642), // WELL
    r(1320, 722, 1452, 778), // VEGETABLE PATCH
    r(1484, 1022, 1566, 1075), // HORSE STABLE
    r(1666, 893, 1840, 920), // ROSE GARDEN
    // The courtyard fountain, the well, the rose garden's gazebo.
    r(1528, 148, 1637, 253),
    r(1376, 650, 1438, 712),
    r(1765, 790, 1882, 885),
  ],
  minPx: 640,
};

// ---- Sizes --------------------------------------------------------------

// Token sizes in CSS px for a map drawn `mapPx` wide. Tokens are HTML (so
// names stay legible on a phone), which makes their size relative to the map
// change with the map's size — placement needs these numbers too. They follow
// the map's drawn HEIGHT, so a wide map doesn't get giant tokens.
export type MapMetrics = {
  avatar: number;
  font: number;
  barMax: number;
  barH: number;
  // Map units per CSS px.
  unit: number;
};

const clamp = (min: number, v: number, max: number) => Math.min(max, Math.max(min, v));

export function mapMetrics(mapPx: number, plan: MapPlan): MapMetrics {
  const px = Math.max(1, mapPx);
  const tall = ((px * plan.h) / plan.w) * (plan.tokenScale ?? 1);
  const font = clamp(10, tall * 0.0215, 13.5);
  return {
    avatar: clamp(26, tall * 0.064, 46),
    font,
    barMax: clamp(64, tall * 0.17, 124),
    barH: Math.round(font * 1.35 + 6),
    unit: plan.w / px,
  };
}

// Width of a name bar in px (an estimate — real text is measured by the
// browser; this only has to be close enough to keep tokens apart).
export function barWidthPx(name: string, m: MapMetrics): number {
  return Math.max(m.avatar, Math.min(m.barMax, name.length * m.font * 0.6 + 14));
}

// ---- Placement ----------------------------------------------------------

// "dead" tokens only appear on maps that show the dead (Certainty can read a
// dead player's role): they lie in the Morgue.
export type TokenKind = "free" | "prison" | "hospital" | "dead";

export type TokenInput = {
  id: string;
  kind: TokenKind; // which kind of room this player belongs in
};

export type PlacedToken = { id: string; x: number; y: number; roomId: string };

// A token's size in map units (name bar wide, avatar + bar tall).
export function tokenSize(name: string, m: MapMetrics): { w: number; h: number } {
  return {
    w: barWidthPx(name, m) * m.unit,
    h: (m.avatar + 3 + m.barH) * m.unit,
  };
}

// The sizes the scatter works with, whatever width the map is drawn at: the
// narrowest map's (phones, `minPx`). In map units a token is biggest there
// (tokens follow the map's height, but are clamped to a minimum size), so on
// a wider map tokens only come out with a little more room between them than
// planned — and everyone stands in the same spot at every width (2026-12-10:
// a measured width used to reshuffle everyone when the page settled).
export function placementMetrics(plan: MapPlan): MapMetrics {
  return mapMetrics(plan.minPx, plan);
}

// The box every token is planned with: as wide as the widest name bar, so
// where people stand doesn't depend on their names (the room page swaps in
// the server's display names a moment into each phase, which used to
// reshuffle everyone).
export function placeSize(m: MapMetrics): { w: number; h: number } {
  return { w: m.barMax * m.unit, h: (m.avatar + 3 + m.barH) * m.unit };
}

// How far a token's face (its avatar) sits above the token's centre, in map
// units. Rooms place the face; the name bar hangs below it.
export function faceLift(m: MapMetrics): number {
  return ((3 + m.barH) / 2) * m.unit;
}

// FNV-1a: a small, stable string hash.
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// mulberry32: a tiny seeded random generator → [0, 1).
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Box = { x: number; y: number; w: number; h: number }; // centre + size

// Gap between two boxes: positive = apart by that much, negative = overlap.
export function gap(a: Box, b: Box): number {
  return Math.max(
    Math.abs(a.x - b.x) - (a.w + b.w) / 2,
    Math.abs(a.y - b.y) - (a.h + b.h) / 2
  );
}

// Enough room between two tokens that they read as separate (map units).
export const COMFORT = 14;
// Spots tried per token; the reserved rooms are small, so they try harder.
const CANDIDATES: Record<TokenKind, number> = { free: 96, prison: 120, hospital: 120, dead: 120 };

// The parts of a plan tokens keep off, as boxes (centre + size).
export function keepOffBoxes(plan: MapPlan): Box[] {
  return plan.keepOff.map((k) => ({ x: k.x + k.w / 2, y: k.y + k.h / 2, w: k.w, h: k.h }));
}

// Whether a point is inside any of the rects (grown by `slack` on every side).
export function inRects(x: number, y: number, rects: Rect[], slack = 0): boolean {
  return rects.some(
    (q) => x >= q.x - slack && x <= q.x + q.w + slack && y >= q.y - slack && y <= q.y + q.h + slack
  );
}

// The room kind a token belongs in.
const roomKindFor: Record<TokenKind, RoomKind> = {
  free: "free",
  prison: "prison",
  hospital: "hospital",
  dead: "morgue",
};

// Scatter the tokens over a plan (the castle by default). Each token tries
// random spots in its rooms and keeps the first one that clears every token
// already placed and the lettering; when none does — a crowded room — it keeps
// the spot that overlaps the other tokens least (covering a room name is the
// lesser evil: in the cells and the Infirmary the name sits mid-room). Reserved
// rooms (cells, infirmary, morgue) fill first since their space is the
// tightest. Overflow rooms (`tier`: the Court Cage, outside the walls) are
// only tried once a token's own rooms have no spot clear of the others, and
// as a last resort a reserved token stands in an open room — it still shows
// what it is (bars, a red cross, a ghost).
//
// Stable on purpose (2026-12-10, Matthijs: "the character icons keep flying
// around"): every token is planned at the same size (placeSize — names don't
// count) and draws its spots from its OWN seeded sequence (seed + id), in an
// order that depends only on the seed and the ids. So the same people give
// the same scene whatever order the list comes in, and one person more or
// less only moves whoever would have stood where they stand. Pass
// placementMetrics(plan) for the same scene at every map width.
export function placeTokens(
  tokens: TokenInput[],
  seed: string,
  m: MapMetrics,
  plan: MapPlan = CASTLE_PLAN
): PlacedToken[] {
  const { w, h } = placeSize(m);
  const lift = faceLift(m);

  // The lettering etc. Tokens keep off them when they can.
  const labels: Box[] = keepOffBoxes(plan);
  const placed: Box[] = [];

  // Seeded shuffle (by id), then reserved rooms first.
  const order = tokens
    .map((t) => ({ t, k: hash(`${seed}|${t.id}`) }))
    .sort((a, b) => a.k - b.k || (a.t.id < b.t.id ? -1 : 1))
    .map((x) => x.t)
    .sort((a, b) => Number(a.kind === "free") - Number(b.kind === "free"));

  const freeRooms = plan.rooms.filter((r) => r.kind === "free");
  const LAST = 99;
  const roomsFor = (k: TokenKind): { room: CastleRoom; tier: number }[] => {
    const own = plan.rooms.filter((r) => r.kind === roomKindFor[k]);
    // A plan without a room of this kind: stand with everyone else.
    if (!own.length || k === "free") return freeRooms.map((room) => ({ room, tier: 0 }));
    return [
      ...own.map((room) => ({ room, tier: room.tier ?? 0 })),
      ...freeRooms.map((room) => ({ room, tier: LAST })),
    ];
  };

  type Pick = { box: Box; room: CastleRoom; tok: number; lab: number };
  // Clear of the other tokens first, then of the lettering.
  const better = (a: Pick, b: Pick | null) =>
    !b || (a.tok !== b.tok ? a.tok > b.tok : a.lab > b.lab);

  const out: PlacedToken[] = [];
  for (const t of order) {
    const rand = rng(hash(`${seed}:${t.id}`));
    const rooms = roomsFor(t.kind);
    const tiers = [...new Set(rooms.map((q) => q.tier))].sort((a, b) => a - b);

    // (Typed by a cast: tryAt below assigns it, which TS can't see.)
    let best = null as Pick | null;
    for (const tier of tiers) {
      // A crowded cell is still better than leaving it: stand in an open
      // room only when the best spot in the reserved ones covers a third of
      // someone.
      if (best && best.tok >= (tier === LAST ? -h / 3 : COMFORT)) break;
      const spots = rooms
        .filter((q) => q.tier === tier)
        .flatMap(({ room }) => room.spawn.map((rect) => ({ room, rect })));
      const total = spots.reduce((s, q) => s + q.rect.w * q.rect.h, 0);
      // Scores a spot whose face is at (fx, fy); true when it's clear of
      // everything.
      const tryAt = (fx: number, fy: number, room: CastleRoom) => {
        // The face lands in the room; the token's centre is a little lower.
        // Keep the whole token on the map.
        const box: Box = {
          x: Math.min(plan.w - w / 2, Math.max(w / 2, fx)),
          y: Math.min(plan.h - h / 2, Math.max(h / 2, fy + lift)),
          w,
          h,
        };
        let tok = COMFORT;
        for (const p of placed) tok = Math.min(tok, gap(box, p));
        let lab = 0;
        for (const l of labels) lab = Math.min(lab, gap(box, l));
        const cand: Pick = { box, room, tok, lab };
        if (better(cand, best)) best = cand;
        return tok >= COMFORT && lab >= 0;
      };
      let clear = false;
      for (let i = 0; i < CANDIDATES[t.kind] && !clear; i++) {
        // A patch of floor weighted by its size, then a spot inside it.
        let pick = rand() * total;
        let spot = spots[spots.length - 1];
        for (const q of spots) {
          pick -= q.rect.w * q.rect.h;
          if (pick <= 0) {
            spot = q;
            break;
          }
        }
        let fx = spot.rect.x + rand() * spot.rect.w;
        let fy = spot.rect.y + rand() * spot.rect.h;
        // In the small reserved rooms people stand against a wall (patients
        // in the beds along it), which leaves the middle for the next one.
        if (spot.room.kind !== "free") {
          if (rand() < 0.5) fy = rand() < 0.5 ? spot.rect.y : spot.rect.y + spot.rect.h;
          else fx = rand() < 0.5 ? spot.rect.x : spot.rect.x + spot.rect.w;
        }
        // Clear of everything: good enough — keep the first such spot, so the
        // scatter stays random instead of drifting into the corners.
        clear = tryAt(fx, fy, spot.room);
      }
      // A tight room (two patients in the Infirmary) often only has room in
      // its far corners, which random tries can miss.
      if (!clear && t.kind !== "free") {
        for (const { room, rect } of spots) {
          for (const [fx, fy] of [
            [rect.x, rect.y],
            [rect.x + rect.w, rect.y],
            [rect.x, rect.y + rect.h],
            [rect.x + rect.w, rect.y + rect.h],
          ]) {
            if (tryAt(fx, fy, room)) break;
          }
        }
      }
    }
    if (!best) continue;
    placed.push(best.box);
    out.push({ id: t.id, x: best.box.x, y: best.box.y, roomId: best.room.id });
  }
  return out;
}

export function roomById(id: string, plan: MapPlan = CASTLE_PLAN): CastleRoom | undefined {
  return plan.rooms.find((r) => r.id === id);
}

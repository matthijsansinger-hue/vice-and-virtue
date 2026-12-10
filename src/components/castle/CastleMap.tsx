"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { motion } from "framer-motion";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { InkDrop } from "@/components/InkName";
import {
  CASTLE_PLAN,
  mapMetrics,
  placeTokens,
  roomById,
  tokenSize,
  type CastleRoom,
  type MapMetrics,
  type MapPlan,
  type PlacedToken,
  type TokenKind,
} from "@/lib/castle";
import { COURTYARD_PLAN } from "@/lib/courtyard";
import { gameColors } from "@/lib/gameColors";
import { displayedName } from "@/lib/swaps";
import { usePlayerCharacters } from "@/lib/usePlayerCharacters";
import type { Player, Room } from "@/lib/types";

// The interactive map. Every living player stands somewhere on it as their
// avatar + this game's name bar, over the artist's chalk floor plan. In role
// actions it's the castle and tapping a player opens the role's menu for them
// (Murder: Kill); each role brings its own cursor, accent colour and menu. In
// Outreach it's the courtyard: tapping a player opens your chat with them, and
// the people who are talking gather into huddles (`arrange`). Where people
// stand: lib/castle.ts and lib/courtyard.ts.
//
// The plans are landscape. On a screen narrower than the plan's `minPx` the
// map keeps that width and pans sideways (it opens centred on you, and on
// whoever you tap), so names stay legible on a phone.

// A plan plus how to draw around it.
export type MapView = {
  plan: MapPlan;
  // Night (light ink on dark — both chalk plans) or day.
  tone: "night" | "day";
};

export const CASTLE_VIEW: MapView = { plan: CASTLE_PLAN, tone: "night" };
export const COURTYARD_VIEW: MapView = { plan: COURTYARD_PLAN, tone: "night" };

// Per-token extras a screen adds (Outreach: unread dot, level star, open chat).
export type TokenDecor = {
  // Top-left of the avatar (e.g. the red "!" for an unread message).
  badge?: ReactNode;
  // Top-right of the avatar (e.g. the account level star).
  corner?: ReactNode;
  // Highlighted in the accent colour (e.g. the chat that's open).
  active?: boolean;
  // Added to the token's accessible name (e.g. "new message").
  note?: string;
};

// Moves tokens after the scatter (Outreach's huddles) and names the pairs to
// join with a link (one per one-on-one chat).
export type MapArrange = (
  placed: PlacedToken[],
  m: MapMetrics,
  nameOf: (id: string) => string
) => { placed: PlacedToken[]; links?: [string, string][] };

export type CastleMenuContext = {
  name: string;
  room: CastleRoom;
  // A dead player (only on maps that show the dead).
  dead: boolean;
  close: () => void;
};

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const kindOf = (p: Player): TokenKind =>
  p.dead ? "dead" : p.in_prison ? "prison" : p.in_hospital ? "hospital" : "free";

// Iron bars across an imprisoned player's face (the name stays readable).
const BARS =
  "repeating-linear-gradient(90deg, transparent 0 22%, rgba(20,18,28,.7) 22% 25%, rgba(150,154,168,.95) 25% 31%, rgba(20,18,28,.7) 31% 34%, transparent 34% 41.5%)";

export function CastleMap({
  room,
  players,
  myPlayerId,
  cursor,
  accent,
  canPick,
  renderMenu,
  onPick,
  marks = [],
  markIcon,
  dimOthers = true,
  dimUnpickable = false,
  showDead = false,
  label = "Castle map",
  view = CASTLE_VIEW,
  seed,
  arrange,
  decorate,
  ink = null,
  moveMs,
  include,
  onMetrics,
}: {
  room: Room;
  players: Player[];
  myPlayerId: string | null;
  // CSS cursor over the map (Murder: the knife).
  cursor?: string;
  // This role's colour: hover, the open token, the mark.
  accent: string;
  // Whether a player's token can be tapped.
  canPick: (p: Player) => boolean;
  // What a tap opens: the role's menu for that player…
  renderMenu?: (p: Player, ctx: CastleMenuContext) => ReactNode;
  // …or, instead of a menu, what a tap does straight away (Outreach: chat).
  onPick?: (p: Player) => void;
  // Players this role has acted on or picked (Murder: the victim), shown with
  // the role's tool on their avatar.
  marks?: string[];
  markIcon?: ReactNode;
  // Dim everyone who isn't marked (once the action is done).
  dimOthers?: boolean;
  // Dim everyone who can't be picked, so the few who can stand out
  // (Vengeance in prison: only her jailers).
  dimUnpickable?: boolean;
  // Show the dead too, as ghosts lying in the Morgue (Certainty).
  showDead?: boolean;
  label?: string;
  // Which map (the castle by default).
  view?: MapView;
  // The scatter's seed (default: room + day + viewer).
  seed?: string;
  // Moves tokens after the scatter (huddles).
  arrange?: MapArrange;
  decorate?: (p: Player) => TokenDecor | undefined;
  // Torment: the viewer sees numbered ink blots instead of anyone (no faces,
  // colours, prison bars or reserved rooms — see lib/ink.ts).
  ink?: Map<string, number> | null;
  // How long a token takes to glide to a new spot (default 700 ms; the
  // results map walks people over more slowly).
  moveMs?: number;
  // Who stands on the map at all (default: everyone; the dead only with
  // showDead). Everyone in `players` still counts for this game's colours.
  include?: (p: Player) => boolean;
  // Told the token sizes whenever the map settles on a width (the same
  // metrics `arrange` gets), so a parent can work out a whole scene ahead
  // (the results map plans every walk before the first one starts).
  onMetrics?: (m: MapMetrics) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const tokenRefs = useRef(new Map<string, HTMLButtonElement>());
  const [mapPx, setMapPx] = useState(0);
  const [frameW, setFrameW] = useState(0);
  // Panning (phones): whether there's more map off each side.
  const [more, setMore] = useState({ left: false, right: false });
  const [openId, setOpenId] = useState<string | null>(null);
  const { plan } = view;
  const night = view.tone === "night";

  const updateMore = () => {
    const f = frameRef.current;
    if (!f) return;
    const max = f.scrollWidth - f.clientWidth;
    const next = { left: max > 1 && f.scrollLeft > 2, right: max > 1 && f.scrollLeft < max - 2 };
    setMore((cur) => (cur.left === next.left && cur.right === next.right ? cur : next));
  };

  // The map's drawn width decides the token sizes; the frame's width whether
  // it pans.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    const frame = frameRef.current;
    if (!el || !frame) return;
    const measure = () => {
      setMapPx(el.getBoundingClientRect().width);
      setFrameW(frame.clientWidth);
      updateMore();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    ro.observe(frame);
    return () => ro.disconnect();
  }, []);
  const pans = frameW > 0 && frameW < plan.minPx;

  const characters = usePlayerCharacters(players);
  const colors = useMemo(
    () => gameColors(room.id, players.map((p) => p.id)),
    [room.id, players]
  );

  // Everyone on the map: the living, plus the dead when asked.
  const living = useMemo(
    () => players.filter((p) => (showDead || !p.dead) && (include?.(p) ?? true)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [players, showDead]
  );
  const nameOf = (p: Player) =>
    p.id === myPlayerId
      ? "You"
      : ink
        ? `#${ink.get(p.id) ?? "?"}`
        : displayedName(p, room, players, myPlayerId);
  // Under an Envy swap a player shows someone else's name, so they wear that
  // person's face and colour too (shown_as, set by the room page).
  const personaOf = (p: Player) => p.shown_as ?? p.id;
  // Where someone stands gives them away to the tormented, so they see
  // everyone scattered in the open.
  const kindFor = (p: Player): TokenKind => (ink && !p.dead ? "free" : kindOf(p));

  // Placement uses the width rounded to 16 px, so small resizes (a scrollbar
  // appearing) don't reshuffle everyone.
  const bucket = Math.round(mapPx / 16) * 16;
  const placeKey = living
    .map((p) => `${p.id}:${kindFor(p)}:${nameOf(p)}`)
    .join("|");
  const scatterSeed = seed ?? `${room.id}:${room.day}:${myPlayerId ?? ""}`;
  const scattered = useMemo(() => {
    if (bucket <= 0) return [];
    return placeTokens(
      living.map((p) => ({ id: p.id, name: nameOf(p), kind: kindFor(p) })),
      scatterSeed,
      mapMetrics(bucket, plan),
      plan
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeKey, bucket, scatterSeed, plan]);

  useEffect(() => {
    if (bucket > 0) onMetrics?.(mapMetrics(bucket, plan));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bucket, plan]);

  const m = mapMetrics(mapPx || plan.minPx, plan);
  const nameById = (id: string) => {
    const p = living.find((x) => x.id === id);
    return p ? nameOf(p) : "";
  };
  const arranged =
    arrange && scattered.length ? arrange(scattered, mapMetrics(bucket, plan), nameById) : null;
  const placed = arranged?.placed ?? scattered;
  const links = arranged?.links ?? [];
  const tokenH = m.avatar + 3 + m.barH;
  const mapH = (mapPx * plan.h) / plan.w;
  // The hospitalised outside an infirmary (the courtyard has none; a full one
  // spills over) wear a red cross.
  const inHospitalRoom = (roomId: string) => roomById(roomId, plan)?.kind === "hospital";

  const openPlayer = openId ? living.find((p) => p.id === openId) : undefined;
  const openSpot = openId ? placed.find((t) => t.id === openId) : undefined;
  const menuOpen = !!openPlayer && !!openSpot && canPick(openPlayer);

  // Panning: open centred on you (or the middle of the map) the first time
  // the tokens are down…
  const centred = useRef(false);
  useEffect(() => {
    const f = frameRef.current;
    if (!f || centred.current || mapPx <= 0 || placed.length === 0) return;
    centred.current = true;
    if (f.scrollWidth > f.clientWidth + 1) {
      const me = placed.find((t) => t.id === myPlayerId);
      f.scrollLeft = ((me?.x ?? plan.w / 2) / plan.w) * mapPx - f.clientWidth / 2;
    }
    updateMore();
  });
  // …and bring whoever you tap into the middle, so their menu is in view.
  useEffect(() => {
    const f = frameRef.current;
    const spot = openId ? placed.find((t) => t.id === openId) : undefined;
    if (!f || !spot || f.scrollWidth <= f.clientWidth + 1) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    f.scrollTo({
      left: (spot.x / plan.w) * mapPx - f.clientWidth / 2,
      behavior: reduce ? "auto" : "smooth",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId]);

  function close(refocus = false) {
    const id = openId;
    setOpenId(null);
    if (refocus && id) tokenRefs.current.get(id)?.focus();
  }

  // Escape closes the menu and puts focus back on the token.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menuOpen, openId]);

  // Lower tokens paint over higher ones, like standing in front of them.
  const drawOrder = [...placed].sort((a, b) => a.y - b.y);

  return (
    <div role="group" aria-label={label} className="relative">
    <div
      ref={frameRef}
      onScroll={updateMore}
      className={pans ? "overflow-x-auto overscroll-x-contain [scrollbar-width:thin]" : ""}
    >
    <div
      ref={wrapRef}
      className="relative mx-auto touch-manipulation select-none"
      style={{
        aspectRatio: `${plan.w} / ${plan.h}`,
        // As wide as the column, but short enough to sit on one screen — and
        // never narrower than minPx (a phone pans instead).
        width: `max(${plan.minPx}px, min(100%, calc((100dvh - 16rem) * ${plan.w} / ${plan.h})))`,
        cursor,
      }}
      // A tap on the map itself (not a token or the menu) closes the menu.
      onPointerDown={() => menuOpen && close()}
    >
      {/* The artist's floor plan; its room names are part of the drawing. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={plan.src}
        alt=""
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full rounded-xl shadow-[0_10px_30px_rgba(0,0,0,.55)] ring-1 ring-[#b9a7e3]/25"
      />

      {/* One link per chat — chats are one-on-one, so a person in two
          chats has two links, never a ring around a "group". A dashed line
          across the gap between the two, with a speech bubble in the middle,
          gliding with them. Drawn only between their two tokens and BEHIND
          everyone, so a link that has to pass someone else never looks like
          it includes them. */}
      {mapPx > 0 &&
        links.map(([a, b]) => {
          const ta = placed.find((x) => x.id === a);
          const tb = placed.find((x) => x.id === b);
          if (!ta || !tb) return null;
          // Token boxes in px: centre + half-size.
          const boxPx = (t: PlacedToken) => {
            const s = tokenSize(nameById(t.id), m);
            return {
              x: (t.x / plan.w) * mapPx,
              y: (t.y / plan.h) * mapH,
              hw: s.w / m.unit / 2,
              hh: s.h / m.unit / 2,
            };
          };
          const A = boxPx(ta);
          const B = boxPx(tb);
          const dx = B.x - A.x;
          const dy = B.y - A.y;
          // Where the centre-to-centre line leaves each box (as a fraction).
          const exit = (q: { hw: number; hh: number }) =>
            Math.min(dx ? q.hw / Math.abs(dx) : Infinity, dy ? q.hh / Math.abs(dy) : Infinity);
          const fa = exit(A);
          const fb = exit(B);
          const pa = fa + fb < 1 ? { x: A.x + dx * fa, y: A.y + dy * fa } : null;
          const pb = fa + fb < 1 ? { x: B.x - dx * fb, y: B.y - dy * fb } : null;
          const mid = pa && pb ? { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 } : { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
          const len = pa && pb ? Math.hypot(pb.x - pa.x, pb.y - pa.y) : 0;
          const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
          const ink = night ? "rgba(203,189,240,.75)" : "rgba(115,83,51,.8)";
          return (
            <motion.span
              key={a < b ? `${a}|${b}` : `${b}|${a}`}
              aria-hidden
              // Fades in once the two have walked over.
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5, duration: 0.3 }}
              className="pointer-events-none absolute inset-0 z-[5]"
            >
            <span
              className="absolute block transition-[left,top,width,rotate] duration-700 ease-out motion-reduce:transition-none"
              style={{
                left: mid.x,
                top: mid.y,
                width: len,
                height: 0,
                translate: "-50% 0",
                rotate: `${deg}deg`,
                borderTop: `2.5px dashed ${ink}`,
              }}
            >
              <span
                className="absolute left-1/2 top-0 flex items-center justify-center rounded-full border-2"
                style={{
                  width: 16,
                  height: 16,
                  translate: "-50% -50%",
                  marginTop: -1.25,
                  rotate: `${-deg}deg`,
                  borderColor: ink,
                  background: night ? "#271d4b" : "#f6efdc",
                }}
              >
                <svg viewBox="0 0 12 4" width="9" height="3" aria-hidden>
                  <circle cx="1.5" cy="2" r="1.3" fill={ink} />
                  <circle cx="6" cy="2" r="1.3" fill={ink} />
                  <circle cx="10.5" cy="2" r="1.3" fill={ink} />
                </svg>
              </span>
            </span>
            </motion.span>
          );
        })}

      {mapPx > 0 &&
        drawOrder.map((spot) => {
          const p = living.find((x) => x.id === spot.id);
          if (!p) return null;
          const name = nameOf(p);
          const isMe = p.id === myPlayerId;
          const pickable = !isMe && canPick(p);
          const isOpen = menuOpen && openId === p.id;
          const decor = decorate?.(p);
          const isMarked = marks.includes(p.id) || !!decor?.active;
          const dim =
            !isMe &&
            !isMarked &&
            ((dimOthers && marks.length > 0) || (dimUnpickable && !pickable));
          const inkNo = ink && !isMe ? ink.get(p.id) ?? 0 : null;
          // The tormented see no colours: they'd tell people apart.
          const gc = inkNo === null ? colors.get(personaOf(p)) : undefined;
          const roomWhere = roomById(spot.roomId, plan)?.where ?? "in the castle";
          // The dead are ghosts: faded and grey until picked.
          const ghost = p.dead && !isOpen && !isMarked;
          const crossed = p.in_hospital && !p.dead && inkNo === null && !inHospitalRoom(spot.roomId);

          const style = {
            left: pct(spot.x, plan.w),
            top: pct(spot.y, plan.h),
            zIndex: isOpen ? 30 : isMarked ? 20 : 10,
            cursor: "inherit",
            transitionDuration: moveMs ? `${moveMs}ms` : undefined,
            "--ring": gc?.hex ?? (night ? "#b9a7e3" : "#735333"),
            "--accent": accent,
          } as CSSProperties;

          const body = (
            <>
              <span
                className={
                  "relative block rounded-full transition-[transform,box-shadow] duration-150 " +
                  (isOpen || isMarked
                    ? "shadow-[0_0_0_2.5px_var(--accent),0_0_16px_var(--accent)] "
                    : "shadow-[0_0_0_2px_var(--ring),0_3px_8px_rgba(0,0,0,.6)] ") +
                  (pickable && !isOpen
                    ? "group-hover:shadow-[0_0_0_2.5px_var(--accent),0_0_14px_var(--accent)] motion-safe:group-hover:-translate-y-0.5"
                    : "")
                }
                style={{ width: m.avatar, height: m.avatar }}
              >
                {inkNo !== null ? (
                  <InkDrop className="h-full w-full" />
                ) : (
                  <CharacterAvatar
                    character={characters[personaOf(p)] ?? null}
                    initials={name.charAt(0).toUpperCase()}
                    className="h-full w-full"
                    textClass="text-sm"
                  />
                )}
                {p.in_prison && inkNo === null && (
                  <span
                    aria-hidden
                    className="absolute inset-0 rounded-full"
                    style={{ background: BARS }}
                  />
                )}
                {crossed && (
                  <span
                    aria-hidden
                    className="absolute -bottom-1 -right-1.5 z-10 flex items-center justify-center rounded-full bg-[#f4ecdc] ring-2 ring-[#120a1f]"
                    style={{ width: Math.max(14, m.avatar * 0.42), height: Math.max(14, m.avatar * 0.42) }}
                  >
                    <svg viewBox="0 0 10 10" className="h-[72%] w-[72%]" aria-hidden>
                      <path d="M3.9 1h2.2v2.9H9v2.2H6.1V9H3.9V6.1H1V3.9h2.9z" fill="#c62828" />
                    </svg>
                  </span>
                )}
                {decor?.badge && (
                  <span className="absolute -left-1.5 -top-1.5 z-10">{decor.badge}</span>
                )}
                {decor?.corner && !(isMarked && markIcon) && (
                  <span className="absolute -right-2 -top-2 z-10">{decor.corner}</span>
                )}
                {isMarked && markIcon && (
                  <motion.span
                    initial={{ scale: 0, rotate: -40 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: "spring", stiffness: 420, damping: 18 }}
                    className="absolute -right-1.5 -top-1.5 flex items-center justify-center rounded-full ring-2 ring-[#120a1f]"
                    style={{
                      width: Math.max(16, m.avatar * 0.58),
                      height: Math.max(16, m.avatar * 0.58),
                      background: accent,
                    }}
                  >
                    {markIcon}
                  </motion.span>
                )}
              </span>
              <span
                className="relative mt-[3px] block overflow-hidden truncate rounded-[5px] px-1.5 font-semibold shadow-[0_2px_6px_rgba(0,0,0,.55)]"
                style={{
                  maxWidth: m.barMax,
                  height: m.barH,
                  lineHeight: `${m.barH}px`,
                  fontSize: m.font,
                  background: gc?.background ?? (night ? "#3b3b3b" : "#f3ecd6"),
                  color: gc ? (gc.lightText ? "#ffefc5" : "#1d1430") : night ? "#ffefc5" : "#3a2a18",
                }}
              >
                {inkNo !== null ? (
                  <span className="flex h-full items-center gap-1">
                    <span
                      aria-hidden
                      className="inline-block h-[55%] w-6 shrink-0 rounded-full"
                      style={{ background: "#150f1c", filter: "blur(0.6px)" }}
                    />
                    #{inkNo}
                  </span>
                ) : (
                  name
                )}
              </span>
            </>
          );

          const base =
            "group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-[left,top,opacity,filter] duration-700 ease-out motion-reduce:transition-none " +
            (dim ? "opacity-45 saturate-50 " : ghost ? "opacity-60 grayscale " : "");
          const who = inkNo !== null ? `Ink-blotted player ${inkNo}` : name;
          const where =
            (p.dead ? `dead, ${roomWhere}` : roomWhere) +
            (crossed ? ", in hospital" : "") +
            (decor?.note ? `, ${decor.note}` : "");

          if (!pickable) {
            return (
              <div
                key={p.id}
                className={base + (isMe ? "opacity-90" : "")}
                style={style}
                role="img"
                aria-label={isMe ? `You, ${where}` : `${who}, ${where}`}
              >
                {body}
              </div>
            );
          }

          return (
            <button
              key={p.id}
              ref={(el) => {
                if (el) tokenRefs.current.set(p.id, el);
                else tokenRefs.current.delete(p.id);
              }}
              type="button"
              aria-label={`${who}, ${where}`}
              aria-haspopup={onPick ? undefined : "dialog"}
              aria-expanded={onPick ? undefined : isOpen}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => (onPick ? onPick(p) : setOpenId(isOpen ? null : p.id))}
              className={
                base +
                "rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold"
              }
              style={style}
            >
              {body}
            </button>
          );
        })}

      {menuOpen && openPlayer && openSpot && renderMenu && (
        <MenuAnchor
          x={openSpot.x}
          y={openSpot.y}
          planW={plan.w}
          planH={plan.h}
          gapPx={tokenH / 2 + 8}
          mapHeightPx={mapH}
          accent={accent}
          name={nameOf(openPlayer)}
        >
          <MenuBody
            render={renderMenu}
            player={openPlayer}
            name={nameOf(openPlayer)}
            room={roomById(openSpot.roomId, plan) ?? plan.rooms[0]}
            dead={openPlayer.dead}
            onClose={() => close(true)}
          />
        </MenuAnchor>
      )}
    </div>
    </div>
      {/* More map off to the side (phones): a soft fade + chevron. */}
      {pans &&
        (["left", "right"] as const).map((side) =>
          more[side] ? (
            <span
              key={side}
              aria-hidden
              className={
                "pointer-events-none absolute inset-y-0 z-[45] flex w-9 items-center " +
                (side === "left"
                  ? "left-0 justify-start rounded-l-xl bg-gradient-to-r"
                  : "right-0 justify-end rounded-r-xl bg-gradient-to-l") +
                " from-[#080520]/90 to-transparent"
              }
            >
              <svg viewBox="0 0 10 16" className="mx-1 h-4 w-2.5 text-[#cbbdf0]/80" aria-hidden>
                <path
                  d={side === "left" ? "M8 2 2 8l6 6" : "M2 2l6 6-6 6"}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          ) : null
        )}
    </div>
  );
}

// The role's menu for one player (a component, so the menu is rendered by
// React rather than called during the map's render).
function MenuBody({
  render,
  player,
  name,
  room,
  dead,
  onClose,
}: {
  render: (p: Player, ctx: CastleMenuContext) => ReactNode;
  player: Player;
  name: string;
  room: CastleRoom;
  dead: boolean;
  onClose: () => void;
}) {
  return <>{render(player, { name, room, dead, close: onClose })}</>;
}

// The menu floats beside its token, leaning inward near the side walls so it
// never leaves the map sideways. Vertically it opens on the side with room for
// it (measured once it's drawn): below the token in the castle's top half,
// above it in the bottom half, flipping when that side is too short. When
// neither side has room (a tall menu with several actions on a phone), it
// slides to stay inside the map, even if that covers the token.
function MenuAnchor({
  x,
  y,
  planW,
  planH,
  gapPx,
  mapHeightPx,
  accent,
  name,
  children,
}: {
  x: number;
  y: number;
  planW: number;
  planH: number;
  gapPx: number;
  mapHeightPx: number;
  accent: string;
  name: string;
  children: ReactNode;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const preferAbove = y > planH * 0.5;
  // The menu's top edge relative to the token, once measured.
  const [topPx, setTopPx] = useState<number | null>(null);
  useLayoutEffect(() => {
    const h = menuRef.current?.offsetHeight ?? 0;
    const tokenPx = (y / planH) * mapHeightPx;
    const roomAbove = tokenPx - gapPx;
    const roomBelow = mapHeightPx - tokenPx - gapPx;
    const fitsPreferred = h <= (preferAbove ? roomAbove : roomBelow);
    const fitsOther = h <= (preferAbove ? roomBelow : roomAbove);
    const above = fitsPreferred ? preferAbove : fitsOther ? !preferAbove : roomAbove > roomBelow;
    let t = above ? -gapPx - h : gapPx;
    // Keep it inside the map when it can be.
    if (h <= mapHeightPx) {
      t = Math.min(t, mapHeightPx - tokenPx - h);
      t = Math.max(t, -tokenPx);
    }
    setTopPx(t);
  }, [y, planH, gapPx, mapHeightPx, preferAbove]);
  const above = topPx === null ? preferAbove : topPx < 0;
  const side = x < planW * 0.33 ? "left" : x > planW * 0.67 ? "right" : "center";
  const style: CSSProperties = {
    // Until measured: just above / below the token.
    ...(topPx !== null ? { top: topPx } : { [preferAbove ? "bottom" : "top"]: gapPx }),
    ...(side === "left" ? { left: -28 } : side === "right" ? { right: -28 } : { left: 0 }),
    borderColor: `${accent}aa`,
    boxShadow: `0 12px 32px rgba(0,0,0,.6), 0 0 18px ${accent}33`,
  };
  return (
    <div
      className="absolute z-40 h-0 w-0"
      style={{ left: pct(x, planW), top: pct(y, planH), cursor: "auto" }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <motion.div
        ref={menuRef}
        role="dialog"
        aria-label={name}
        initial={{ opacity: 0, scale: 0.9, y: above ? 6 : -6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 460, damping: 30 }}
        className={
          "absolute w-56 rounded-xl border-[1.5px] bg-[#140c28]/95 p-3 text-cream backdrop-blur-sm " +
          (side === "center" ? "-translate-x-1/2 " : "")
        }
        style={{
          ...style,
          transformOrigin: `${side === "left" ? "left" : side === "right" ? "right" : "center"} ${above ? "bottom" : "top"}`,
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}

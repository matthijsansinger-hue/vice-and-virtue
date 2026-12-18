"use client";

// The Play screen's party row: your character in the middle, one party slot on
// each side (a party is you + up to 2 friends). Every character stands in their
// avatar card: the frame of that player's rank ornament around their banner
// colour. Your card stands on your name banner (name, featured badges, account
// level — 2026-12-18); a party member has their name and level under their card.
//
// A slot holds a party member, a friend you've invited (faded, "Invited"), or a
// "+" that opens the friend picker. The leader has a crown before their name;
// the leader can remove a member or cancel an invite (under the slot). Logged
// out you get a plain silhouette (playing needs an account, so the "+" asks you
// to sign up).

import { motion } from "framer-motion";
import { IconCrown, IconPlus } from "@tabler/icons-react";
import { CharacterAvatar } from "./CharacterAvatar";
import { AvatarCard } from "./cosmetics/AvatarCard";
import { Banner } from "./Banner";
import { BannerName } from "./cosmetics/BannerName";
import { useCosmetics, type PlayerCosmetics } from "@/lib/cosmetics";
import { CARD_ASPECT, CARD_FOOT, CARD_H, CARD_PLAIN_FOOT } from "@/lib/frames";
import { isOrnament } from "@/lib/ornaments";
import { LevelStar } from "./LevelStar";
import { fadeUp } from "./ui/royal";
import type { CharacterConfig } from "@/lib/character";
import { PRESENCE_LABEL, type PresenceStatus } from "@/lib/presence";

export type StageMember = {
  name: string;
  character: CharacterConfig | null;
  bannerColor?: string | null;
  ornament?: string | null;
  featuredBadges?: string[];
  level?: number | null;
  leader?: boolean;
};

export type StageSlot =
  | { kind: "empty" }
  | {
      kind: "member";
      userId: string;
      name: string;
      character: CharacterConfig;
      level: number;
      leader: boolean;
      status: PresenceStatus;
    }
  | { kind: "invited"; userId: string; name: string; character: CharacterConfig };

// Every box is an avatar card (CARD_ASPECT); only the height is set.
// Mobile: sizes from the screen's width (the page scrolls). Desktop: the stage
// is a size container that gets whatever height the Play screen has left, so
// the boxes follow that height (100cqh, minus what the name banner and "Leave
// party" take under your card) up to their full size — the screen never has to
// scroll.
const ME_H = "[--h:min(13.5rem,56vw)] sm:[--h:20rem] lg:[--h:clamp(8rem,calc(100cqh_-_6.25rem),38rem)]";
const ME_BOX = "h-[var(--h)]";
const SLOT_BOX = "h-[min(6rem,25vw)] sm:h-48 lg:h-[clamp(6rem,calc((100cqh_-_6.25rem)*0.66),25rem)]";
const ME_UNIT = "[--u:0.5px] lg:[--u:0.54px]";
// Your card stands on your banner: its bottom gem sits where the banner's own
// crest would be, whatever the frame (a plain card stands on the plain bar).
const standOn = (ornament: string | null | undefined) =>
  isOrnament(ornament)
    ? `calc(var(--u) * -86 - var(--h) * ${CARD_FOOT[ornament] / CARD_H})`
    : `calc(var(--u) * -62 - var(--h) * ${CARD_PLAIN_FOOT / CARD_H})`;

export function PartyStage({
  me,
  loggedOut,
  slots,
  canInvite,
  canRemove,
  onAddFriend,
  onRemove,
  onLeave,
}: {
  me: StageMember;
  loggedOut: boolean;
  slots: [StageSlot, StageSlot];
  canInvite: boolean;
  canRemove: boolean;
  onAddFriend: () => void;
  onRemove: (userId: string, name: string) => void;
  onLeave: (() => void) | null;
}) {
  const initials = (me.name || "?").slice(0, 2).toUpperCase();
  // Party members' and invitees' banner colour + ornament.
  const cosmetics = useCosmetics(slots.map((s) => (s.kind === "empty" ? "" : s.userId)));
  const slot = (s: StageSlot) => (
    <Slot
      s={s}
      cosmetics={s.kind === "empty" ? undefined : cosmetics?.[s.userId]}
      canInvite={canInvite}
      canRemove={canRemove}
      onAdd={onAddFriend}
      onRemove={onRemove}
    />
  );
  return (
    <motion.div
      variants={fadeUp}
      className="mx-auto mt-4 max-w-2xl lg:mt-2 lg:flex lg:min-h-[15rem] lg:w-full lg:max-w-6xl lg:flex-1 lg:flex-col lg:justify-center lg:[container-type:size]"
    >
      {/* Phone: slot · you · slot, your banner across the row under them.
          Desktop: the banner is under your card only, the slots stand clear of
          it on both sides. */}
      <div className={`${ME_H} grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center justify-items-center lg:grid-cols-[minmax(0,1fr)_27rem_minmax(0,1fr)] lg:gap-x-6 xl:gap-x-12`}>
        <div className="col-start-1 row-start-1 lg:row-span-2 lg:justify-self-end">{slot(slots[0])}</div>

        <div className="relative z-10 col-start-2 row-start-1">
          {/* Soft spotlight behind your character. */}
          <span
            aria-hidden
            className="pointer-events-none absolute -inset-4 -z-10 rounded-full"
            style={{ background: "radial-gradient(circle at 50% 50%, rgba(227,181,16,.22), rgba(227,181,16,0) 68%)" }}
          />
          {loggedOut ? (
            <span className={`${ME_BOX} block`} style={{ aspectRatio: CARD_ASPECT }}>
              <CharacterAvatar
                character={null}
                initials={initials}
                variant="full"
                className="mx-auto h-full w-[78%] border-2 border-gold/35 bg-cream/5 shadow-[0_10px_30px_rgba(0,0,0,.45)]"
                textClass="text-5xl"
              />
            </span>
          ) : (
            <AvatarCard
              character={me.character}
              initials={initials}
              color={me.bannerColor}
              ornament={me.ornament}
              className={ME_BOX}
              textClass="text-5xl"
            />
          )}
        </div>

        <div className="col-start-3 row-start-1 lg:row-span-2 lg:justify-self-start">{slot(slots[1])}</div>

        {loggedOut ? (
          <span className="col-span-3 row-start-2 mt-3 text-sm text-cream/55 lg:col-span-1 lg:col-start-2">Not signed in</span>
        ) : (
          <div
            className={`${ME_UNIT} col-span-3 row-start-2 w-full max-w-[23rem] lg:col-span-1 lg:col-start-2 lg:max-w-none`}
            style={{ marginTop: standOn(me.ornament) }}
          >
            <Banner
              name={me.name}
              character={me.character}
              initials={initials}
              featuredBadges={me.featuredBadges}
              bannerColor={me.bannerColor}
              ornament={me.ornament}
              level={me.level}
              leader={me.leader}
              avatar={false}
              crest={false}
              className={ME_UNIT}
            />
          </div>
        )}
      </div>

      {onLeave && (
        <div className="text-center">
          <button
            onClick={onLeave}
            className="rounded-lg px-3 py-1 text-xs font-semibold text-cream/60 underline decoration-cream/30 underline-offset-2 transition-colors hover:text-cream"
          >
            Leave party
          </button>
        </div>
      )}
    </motion.div>
  );
}

function Slot({
  s,
  cosmetics,
  canInvite,
  canRemove,
  onAdd,
  onRemove,
}: {
  s: StageSlot;
  cosmetics?: PlayerCosmetics;
  canInvite: boolean;
  canRemove: boolean;
  onAdd: () => void;
  onRemove: (userId: string, name: string) => void;
}) {
  if (s.kind === "empty") {
    const box = "absolute inset-x-[11%] inset-y-[6%] rounded-2xl border-2 border-dashed";
    return (
      <div className="flex flex-col items-center">
        <span className={`${SLOT_BOX} relative block`} style={{ aspectRatio: CARD_ASPECT }}>
          {canInvite ? (
            <motion.button
              type="button"
              onClick={onAdd}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: "spring", stiffness: 380, damping: 22 }}
              aria-label="Invite a friend to your party"
              className={`${box} group flex items-center justify-center border-gold/40 bg-black/20 text-gold/70 transition-colors hover:border-gold hover:bg-gold/10 hover:text-gold`}
            >
              <IconPlus className="h-8 w-8 lg:h-11 lg:w-11" stroke={2.2} aria-hidden />
            </motion.button>
          ) : (
            <span className={`${box} block border-cream/15 bg-black/10`} aria-hidden />
          )}
        </span>
        <span className="mt-0.5 text-[11px] font-semibold uppercase tracking-widest text-cream/50 lg:text-xs">
          {canInvite ? "Invite" : "Open slot"}
        </span>
      </div>
    );
  }

  const invited = s.kind === "invited";
  const sub = invited ? "Invited…" : s.status !== "home" ? PRESENCE_LABEL[s.status] : null;
  return (
    <div className="flex flex-col items-center">
      <AvatarCard
        character={s.character}
        initials={s.name.slice(0, 2).toUpperCase()}
        color={cosmetics?.color}
        ornament={cosmetics?.ornament}
        className={`${SLOT_BOX} ${invited ? "opacity-45" : ""}`}
        textClass="text-3xl"
      />
      <span
        // A fixed width, so a long name never moves the row: it gets a
        // smaller letter, then two lines (BannerName), like in the banners.
        className={`mt-0.5 flex w-0 min-w-full items-center justify-center gap-1 sm:-mx-8 sm:min-w-[calc(100%+4rem)] lg:-mx-10 lg:min-w-[calc(100%+5rem)] [--u:0.46px] [container-type:inline-size] sm:[--u:0.5px] lg:[--u:0.54px] ${invited ? "opacity-60" : ""}`}
      >
        {!invited && s.leader && (
          <span className="shrink-0 text-gold" title="Party leader">
            <IconCrown size={16} stroke={2.4} aria-label="Party leader" />
          </span>
        )}
        {!invited && <LevelStar level={s.level} size={22} />}
        <BannerName name={s.name} room={`(100cqw - ${(invited ? 0 : 26) + (!invited && s.leader ? 20 : 0)}px)`} />
      </span>
      {(sub || canRemove) && (
        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-cream/50 lg:text-[11px]">
          {sub}
          {canRemove && (
            <button
              type="button"
              onClick={() => onRemove(s.userId, s.name)}
              aria-label={invited ? `Cancel the invite to ${s.name}` : `Remove ${s.name} from the party`}
              className="rounded px-1 py-0.5 uppercase tracking-widest text-cream/60 underline decoration-cream/30 underline-offset-2 transition-colors hover:text-red-300"
            >
              {invited ? "Cancel" : "Remove"}
            </button>
          )}
        </span>
      )}
    </div>
  );
}

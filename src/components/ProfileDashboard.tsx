"use client";

// The profile layout, shared by the hub "Profile" tab + /profile (editable, your
// own) and another player's /profile/[id] (read-only). Identity is shown as the
// in-game BANNER + the avatar card; when editable, tapping the banner opens the
// banner customizer (colour + ornament, 2026-12-18) and the card the character
// picker. Self-contained — loads stats, earned badges and founder rank from
// `profile`. Level, current rank and highest rank show for anyone (2026-12-18).

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { IconBrush } from "@tabler/icons-react";
import { heading, staggerContainer, fadeUp } from "@/components/ui/royal";
import { updateProfile, saveCharacter, setBannerColor, setBannerOrnament } from "@/lib/profile";
import { getPeakRankTier } from "@/lib/cosmetics";
import { isColorTier, type ColorTier } from "@/lib/levelColors";
import { isOrnament, type OrnamentTier } from "@/lib/ornaments";
import type { CharacterConfig } from "@/lib/character";
import { getMyEconomy, getAccountXp, levelFromXp } from "@/lib/economy";
import { getUserStats, type UserStats } from "@/lib/stats";
import {
  awardAchievement,
  getAccountOlderCount,
  getEarnedBadges,
  hasAnyAcceptedFriend,
} from "@/lib/achievements";
import type { Profile } from "@/lib/types";
import { Banner } from "@/components/Banner";
import { AvatarCard } from "@/components/cosmetics/AvatarCard";
import { ProfileRanks } from "@/components/RankPanel";
import { ProfileStats } from "@/components/ProfileStats";
import { BadgesShowcase } from "@/components/BadgesShowcase";
import { FeaturedBadges } from "@/components/FeaturedBadges";
import { BannerCustomizer } from "@/components/BannerCustomizer";
import { CharacterCreator } from "@/components/CharacterCreator";

// The stored picks; anything retired reads as the default.
const colorOf = (p: Profile): ColorTier | null => (isColorTier(p.banner_color) ? p.banner_color : null);
const ornamentOf = (p: Profile): OrnamentTier | null => (isOrnament(p.banner_ornament) ? p.banner_ornament : null);

// The name banner's and the avatar card's size on the profile.
const PROFILE_BANNER = "[--u:0.56px] sm:[--u:0.66px]";
const PROFILE_CARD = "h-[22rem] sm:h-[24rem]";

function FounderChip() {
  return (
    <span className="rounded-full border border-gold/60 bg-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gold">
      Founder
    </span>
  );
}

export function ProfileDashboard({
  profile,
  editable = true,
}: {
  profile: Profile;
  editable?: boolean; // false → read-only view of another player
}) {
  // Local copies so edits show instantly without re-fetching the profile.
  const [character, setCharacter] = useState<CharacterConfig | null>(profile.appearance);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [earned, setEarned] = useState<Set<string>>(new Set());
  const [featured, setFeatured] = useState<string[]>(profile.featured_badges ?? []);
  const [bannerColor, setColor] = useState<ColorTier | null>(colorOf(profile));
  const [ornament, setOrnament] = useState<OrnamentTier | null>(ornamentOf(profile));
  const [peakTier, setPeakTier] = useState<number | null | undefined>(undefined);
  const [level, setLevel] = useState(1);
  const [levelProgress, setLevelProgress] = useState(0);
  const [xpInto, setXpInto] = useState<number | undefined>(undefined);
  const [xpForNext, setXpForNext] = useState<number | undefined>(undefined);
  const [founderRank, setFounderRank] = useState<number | undefined>(undefined);
  // Which customizer is open: the character editor, the banner colors, or none.
  const [customize, setCustomize] = useState<null | "character" | "banner">(null);

  // Keep local cosmetic state in sync if the profile object changes.
  useEffect(() => {
    setCharacter(profile.appearance);
    setFeatured(profile.featured_badges ?? []);
    setColor(colorOf(profile));
    setOrnament(ornamentOf(profile));
  }, [profile]);

  // Level. Your own comes from getMyEconomy (+ your highest rank, for the
  // ornaments); another player's level from the public get_account_xp RPC.
  useEffect(() => {
    let active = true;
    function applyXp(xp: number) {
      const l = levelFromXp(xp);
      setLevel(l.level);
      setLevelProgress(l.progress);
      setXpInto(l.xpIntoLevel);
      setXpForNext(l.xpForNext);
    }
    if (editable) {
      getMyEconomy().then((e) => {
        if (active && e) applyXp(e.xp);
      });
      getPeakRankTier(profile.id).then((p) => {
        if (active) setPeakTier(p);
      });
    } else {
      getAccountXp(profile.id).then((xp) => {
        if (active && xp != null) applyXp(xp);
      });
    }
    return () => {
      active = false;
    };
  }, [profile.id, editable]);

  // Stats + earned badges + founder rank (public — works for any player).
  useEffect(() => {
    let active = true;
    (async () => {
      if (editable && (await hasAnyAcceptedFriend(profile.id))) {
        await awardAchievement("friend_added");
      }
      const s = await getUserStats(profile.id);
      if (!active) return;
      setStats(s);
      const e = await getEarnedBadges(profile.id, profile.created_at, s);
      if (active) setEarned(e);
      const older = await getAccountOlderCount(profile.created_at);
      if (active && older !== null) setFounderRank(older + 1);
    })().catch(() => {
      /* stats/badges are non-critical; leave them blank on error */
    });
    return () => {
      active = false;
    };
  }, [profile.id, profile.created_at, editable]);

  function handleFeatured(ids: string[]) {
    setFeatured(ids);
    updateProfile({ featured_badges: ids }).catch(() => {});
  }

  // Wear a colour / ornament at once; put the old one back if the server
  // says no (locked, or migration 163 not run yet).
  async function handleColor(tier: ColorTier | null): Promise<boolean> {
    const before = bannerColor;
    setColor(tier);
    const ok = await setBannerColor(tier).then((r) => r.ok).catch(() => false);
    if (!ok) setColor(before);
    return ok;
  }
  async function handleOrnament(tier: OrnamentTier | null): Promise<boolean> {
    const before = ornament;
    setOrnament(tier);
    const ok = await setBannerOrnament(tier).then((r) => r.ok).catch(() => false);
    if (!ok) setOrnament(before);
    return ok;
  }

  function handleCharacter(c: CharacterConfig) {
    const before = character;
    setCharacter(c);
    // A failed save puts the old one back rather than showing a pick that
    // didn't stick (a successful one refreshes every useAuth — lib/profile.ts).
    saveCharacter(c).catch(() => setCharacter(before));
  }

  const initials = profile.username.slice(0, 2).toUpperCase();
  // Ask the badge system rather than re-deriving the rule here — Founder moved
  // from "first 19 accounts" to "any account before launch" (RELEASE_DATE), and
  // a second copy of that condition would have quietly kept the old one.
  const isFounder = earned.has("first_95");

  return (
    <motion.div
      className="mx-auto flex w-full max-w-3xl flex-col gap-6"
      initial="hidden"
      animate="show"
      variants={staggerContainer}
    >
      {/* Identity: a two-column row as wide as the stats and badges under it —
          banner + featured badges on the LEFT (filling the column), the full
          character on the RIGHT. The banner's top is level with the
          character's top and the featured card stretches to its bottom, so the
          row's edges line up with the boxes below (2026-12-10). Editable (own):
          the banner opens the banner colours, the character the character
          editor. Read-only (visiting): the same, with nothing to click. */}
      {editable ? (
        <motion.div
          variants={fadeUp}
          className="flex flex-col gap-5 pt-2 md:flex-row md:items-stretch md:gap-6"
        >
          {/* Left: banner (top) + featured badges (filling the rest). */}
          <div className="flex w-full min-w-0 flex-col gap-3 md:flex-1">
            <div className="flex flex-col items-start gap-2">
              <button
                type="button"
                onClick={() => setCustomize("banner")}
                aria-label="Customize your banner"
                className="block w-full rounded-2xl text-left transition-[filter] hover:brightness-110"
              >
                <Banner
                  name={profile.username}
                  character={character}
                  initials={initials}
                  featuredBadges={featured}
                  bannerColor={bannerColor}
                  ornament={ornament}
                  level={level}
                  levelProgress={levelProgress}
                  avatar={false}
                  className={PROFILE_BANNER}
                />
              </button>
              {/* Under the banner: the XP toward the next level, and Founder. */}
              <div className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1">
                {xpInto != null && xpForNext != null && level != null && (
                  <span className="text-xs text-cream/75">
                    {xpInto.toLocaleString()} / {xpForNext.toLocaleString()} XP to level {level + 1}
                  </span>
                )}
                {isFounder && <FounderChip />}
              </div>
            </div>
            <FeaturedBadges
              earned={earned}
              featured={featured}
              onChange={handleFeatured}
              className="flex-1"
            />
          </div>

          {/* Right: the full character — click to change it */}
          <div className="flex shrink-0 flex-col items-center">
            <button
              type="button"
              onClick={() => setCustomize("character")}
              aria-label="Change your character"
              className="group relative block"
            >
              <AvatarCard
                character={character}
                initials={initials}
                color={bannerColor}
                ornament={ornament}
                className={`${PROFILE_CARD} transition-[filter] group-hover:brightness-110`}
                textClass="text-5xl"
              />
              <span className="absolute -bottom-1 -right-1 flex h-9 w-9 items-center justify-center rounded-full border border-gold/60 bg-panel text-gold shadow-[0_0_10px_rgba(227,181,16,.35)] transition-colors group-hover:bg-gold/15">
                <IconBrush size={18} aria-hidden />
              </span>
            </button>
          </div>
        </motion.div>
      ) : (
        <motion.div
          variants={fadeUp}
          className="flex flex-col gap-5 pt-2 md:flex-row md:items-stretch md:gap-6"
        >
          {/* Left: banner (top) + featured badges (filling the rest) — same
              framing as your own profile, but read-only. */}
          <div className="flex w-full min-w-0 flex-col gap-3 md:flex-1">
            <div className="flex flex-col items-start gap-2">
              <Banner
                name={profile.username}
                character={character}
                initials={initials}
                featuredBadges={featured}
                bannerColor={bannerColor}
                ornament={ornament}
                level={level}
                levelProgress={levelProgress}
                avatar={false}
                className={PROFILE_BANNER}
              />
              {isFounder && (
                <span className="flex w-full justify-center">
                  <FounderChip />
                </span>
              )}
            </div>
            <FeaturedBadges earned={earned} featured={featured} readOnly className="flex-1" />
          </div>

          {/* Right: their character — read-only (no edit affordance). */}
          <div className="flex shrink-0 flex-col items-center">
            <AvatarCard
              character={character}
              initials={initials}
              color={bannerColor}
              ornament={ornament}
              className={PROFILE_CARD}
              textClass="text-5xl"
            />
          </div>
        </motion.div>
      )}

      {/* Ranked: where they are now + the highest they ever were. */}
      <motion.div variants={fadeUp}>
        <ProfileRanks userId={profile.id} own={editable} />
      </motion.div>

      {/* Stats (summary + milestones). */}
      <motion.div variants={fadeUp} className="flex flex-col gap-6">
        <ProfileStats stats={stats} />
      </motion.div>

      {/* Earned badges — underneath the milestones, collapsed by default. In a
          dark-blue box like the others, so the list reads on the castle. */}
      <motion.div
        variants={fadeUp}
        className="rounded-2xl border border-gold/20 bg-[#14132e]/75 p-4 backdrop-blur-sm"
      >
        <BadgesShowcase earned={earned} founderRank={founderRank} />
      </motion.div>

      {/* Customize modals — separate: the banner opens banner colors, the
          character widget opens the character editor (editable only). */}
      {editable && customize && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/70 p-4"
          onClick={() => setCustomize(null)}
        >
          <div className="flex min-h-full items-start justify-center">
            <div
              className={
                "my-8 w-full rounded-2xl border-2 border-gold bg-home-bg p-5 text-cream shadow-2xl " +
                (customize === "banner" ? "max-w-4xl" : "max-w-md")
              }
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h2 className={`text-lg font-semibold text-gold ${heading}`}>
                  {customize === "character" ? "Your character" : "Banner & avatar card"}
                </h2>
                <button
                  type="button"
                  onClick={() => setCustomize(null)}
                  aria-label="Close"
                  className="-mt-1 text-2xl leading-none text-cream/60 hover:text-cream"
                >
                  &times;
                </button>
              </div>

              <div className="mt-4">
                {customize === "character" ? (
                  <CharacterCreator character={character} onChange={handleCharacter} />
                ) : (
                  <BannerCustomizer
                    username={profile.username}
                    character={character}
                    featured={featured}
                    level={level}
                    peakTier={peakTier}
                    bannerColor={bannerColor}
                    ornament={ornament}
                    onColor={handleColor}
                    onOrnament={handleOrnament}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}

"use client";

import { useEffect, useState } from "react";
import {
  IconLock,
  IconCheck,
  IconSparkles,
  IconChevronLeft,
  IconChevronRight,
} from "@tabler/icons-react";
import {
  getSeason,
  claimSeasonTier,
  buySeasonPremium,
  tierReward,
  SEASON_NAME,
  SEASON_TIERS,
  SEASON_XP_PER_TIER,
  SEASON_PREMIUM_PRICE,
  type SeasonState,
  type SeasonRewardKind,
} from "@/lib/season";
import { type AccountEconomy } from "@/lib/economy";
import { heading } from "@/components/ui/royal";
import { SoulShardIcon, LifeProficiencyIcon, ManoIcon } from "./CurrencyIcons";

type NodeState = "locked" | "claimable" | "claimed" | "needs_premium";

const PER_PAGE = 5; // tiers shown per desktop page
// Free tier 50's guaranteed Divine fragment gets a divine-gold widget.
const DIVINE_GOLD = "linear-gradient(160deg,#ffe8a3 0%,#e3b510 45%,#8a6a16 100%)";

// The season pass, a tab of its own on the hub since 2026-12-18 (it was an
// overlay behind a ribbon on the Play screen), on the hub's castle in the void.
// Two tracks, each its own glass panel (2026-12-19) with the tier numbers on a
// line between them; a reward is claimable once its tier is reached. Desktop:
// the premium panel above the free one, 5 tiers a page with arrows. Mobile: the
// free panel left of the premium one, all tiers in one scroll.
export function BattlePass({
  econ,
  onChanged,
}: {
  econ: AccountEconomy | null;
  onChanged: () => void;
}) {
  const [season, setSeason] = useState<SeasonState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    getSeason().then((s) => {
      setSeason(s);
      if (s) {
        const last = Math.ceil(SEASON_TIERS / PER_PAGE) - 1;
        setPage(Math.min(last, Math.max(0, Math.floor((Math.max(1, s.tier) - 1) / PER_PAGE))));
      }
    });
  }, []);

  async function refresh() {
    const s = await getSeason();
    setSeason(s);
    onChanged();
  }

  async function claim(t: number, premium: boolean) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await claimSeasonTier(t, premium);
      if (res.ok) await refresh();
      else if (res.reason === "no_premium") setError("Unlock the premium pass first.");
      else if (res.reason === "locked") setError("You haven't reached that tier yet.");
      else if (res.reason !== "claimed") setError("Couldn't claim that tier.");
    } catch {
      setError("Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function buyPremium() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await buySeasonPremium();
      if (res.ok || res.reason === "owned") await refresh();
      else if (res.reason === "insufficient") setError("Not enough Mano.");
      else setError("Couldn't unlock the premium pass.");
    } catch {
      setError("Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const tier = season?.tier ?? 0;
  const maxed = tier >= SEASON_TIERS;
  const intoTier = maxed ? SEASON_XP_PER_TIER : (season?.seasonXp ?? 0) - tier * SEASON_XP_PER_TIER;
  const prog = maxed ? 1 : Math.max(0, Math.min(1, intoTier / SEASON_XP_PER_TIER));
  const mano = econ?.mano ?? 0;

  function stateFor(t: number, premium: boolean): NodeState {
    const reached = t <= tier;
    if (premium && !season?.premium) return "needs_premium";
    const claimed = (premium ? season?.claimedPremium : season?.claimedFree)?.includes(t) ?? false;
    if (claimed) return "claimed";
    if (!reached) return "locked";
    return "claimable";
  }

  const allTiers = Array.from({ length: SEASON_TIERS }, (_, i) => i + 1);
  const pageCount = Math.ceil(SEASON_TIERS / PER_PAGE);
  const pageTiers = allTiers.slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

  return (
    <div className="flex flex-1 flex-col text-cream">
      {/* Header: stays in view on a phone while the tiers scroll. */}
      <div className="sticky top-0 z-10 shrink-0 border-b border-cream/10 bg-[#131222]/45 px-4 py-3 backdrop-blur-md sm:px-6 lg:static lg:bg-[#131222]/25">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.3em] text-cream/55">Season 1</p>
            <h1
              className={`${heading} truncate text-2xl font-bold text-gold drop-shadow-[0_1px_3px_rgba(0,0,0,.8)]`}
            >
              {SEASON_NAME}
            </h1>
          </div>

        <div className="mt-3 flex items-center gap-3">
          <span className="shrink-0 text-sm font-semibold text-gold">
            Tier {tier}
            <span className="text-cream/40"> / {SEASON_TIERS}</span>
          </span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-black/45 ring-1 ring-white/10">
            <span className="block h-full rounded-full bg-gold" style={{ width: `${Math.round(prog * 100)}%` }} />
          </span>
          <span className="shrink-0 text-xs text-cream/55">
            {maxed ? "Maxed" : `${Math.round(intoTier)}/${SEASON_XP_PER_TIER} XP`}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          {season?.premium ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/60 bg-violet-500/20 px-3 py-1 text-xs font-semibold text-violet-100">
              <IconCheck size={13} aria-hidden /> Premium unlocked
            </span>
          ) : (
            <button
              onClick={buyPremium}
              disabled={busy || mano < SEASON_PREMIUM_PRICE}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-home-bg transition-opacity hover:opacity-90 disabled:opacity-40"
              title={mano >= SEASON_PREMIUM_PRICE ? "Unlock the premium pass" : "Not enough Mano"}
            >
              <IconSparkles size={15} aria-hidden /> Unlock Premium
              <span className="inline-flex items-center gap-1">
                <ManoIcon size={13} /> {SEASON_PREMIUM_PRICE}
              </span>
            </button>
          )}
          {error && <span className="text-xs text-red-200">{error}</span>}
        </div>

        {/* Mobile: the two columns' names, in view while they scroll. */}
        <div className="mt-3 grid grid-cols-[1fr_2.5rem_1fr] gap-2 text-center lg:hidden">
          <TrackName />
          <span />
          <TrackName premium locked={!season?.premium} />
        </div>
      </div>

      {/* Mobile: the two tracks side by side, every tier in one scroll. */}
      <div className="grid flex-1 grid-cols-[1fr_2.5rem_1fr] gap-2 p-3 lg:hidden">
        <div className={GLASS + " flex flex-col items-center gap-4 py-4"} style={glass(false)}>
          {allTiers.map((t) => (
            <TierNode key={t} kind={tierReward(t)} state={stateFor(t, false)} onClaim={() => claim(t, false)} />
          ))}
        </div>
        <div className="relative flex flex-col items-center gap-4 py-4">
          <TierLine vertical />
          {allTiers.map((t) => (
            <span key={t} className="flex h-16 items-center">
              <TierNumber t={t} reached={t <= tier} />
            </span>
          ))}
        </div>
        <div className={GLASS + " flex flex-col items-center gap-4 py-4"} style={glass(true)}>
          {allTiers.map((t) => (
            <TierNode key={t} kind={tierReward(t)} state={stateFor(t, true)} premium onClaim={() => claim(t, true)} />
          ))}
        </div>
      </div>

      {/* Desktop: the premium track above the free one, 5 tiers a page. */}
      <div className="mx-auto hidden w-full max-w-7xl flex-1 items-center gap-4 px-5 py-5 lg:flex">
        <PageArrow dir="left" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))} />
        <div className="mx-auto flex max-w-6xl flex-1 flex-col gap-3">
          <section className={GLASS + " px-5 pb-5 pt-3 backdrop-blur-xs"} style={glass(true)}>
            <TrackName premium locked={!season?.premium} />
            <div className="mt-2 grid grid-cols-5 justify-items-center">
              {pageTiers.map((t) => (
                <TierNode key={t} kind={tierReward(t)} state={stateFor(t, true)} premium big onClaim={() => claim(t, true)} />
              ))}
            </div>
          </section>
          <div className="relative grid grid-cols-5 justify-items-center px-5 py-1">
            <TierLine />
            {pageTiers.map((t) => (
              <TierNumber key={t} t={t} reached={t <= tier} big />
            ))}
          </div>
          <section className={GLASS + " px-5 pb-5 pt-3 backdrop-blur-xs"} style={glass(false)}>
            <TrackName />
            <div className="mt-2 grid grid-cols-5 justify-items-center">
              {pageTiers.map((t) => (
                <TierNode key={t} kind={tierReward(t)} state={stateFor(t, false)} big onClaim={() => claim(t, false)} />
              ))}
            </div>
          </section>
        </div>
        <PageArrow dir="right" disabled={page >= pageCount - 1} onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))} />
      </div>
    </div>
  );
}

// A track's panel: clear night glass, so the castle shows through. The premium
// one has a breath of violet. (Blurred on desktop only: on a phone the panels
// are as long as the whole pass.)
const GLASS = "rounded-2xl border";
function glass(premium: boolean) {
  return {
    borderColor: premium ? "rgba(196,181,253,.34)" : "rgba(255,239,197,.2)",
    background: premium
      ? "linear-gradient(160deg, rgba(167,139,250,.2), rgba(60,50,120,.12))"
      : "linear-gradient(160deg, rgba(255,255,255,.1), rgba(120,130,190,.07))",
    boxShadow: "inset 0 1px 0 rgba(255,255,255,.14), 0 10px 30px rgba(0,0,0,.28)",
  };
}

function TrackName({ premium = false, locked = false }: { premium?: boolean; locked?: boolean }) {
  return (
    <h2
      className={
        heading +
        " flex items-center justify-center gap-1.5 text-sm uppercase tracking-[0.2em] drop-shadow-[0_1px_2px_rgba(0,0,0,.8)] lg:justify-start " +
        (premium ? "text-violet-200" : "text-cream/85")
      }
    >
      {premium ? "Premium" : "Free"}
      {locked && <IconLock size={14} aria-label="locked" />}
    </h2>
  );
}

// The thin line the tier numbers stand on, between the two panels.
function TierLine({ vertical = false }: { vertical?: boolean }) {
  return (
    <span
      aria-hidden
      className={"absolute bg-gold/25 " + (vertical ? "inset-y-6 left-1/2 w-px" : "inset-x-5 top-1/2 h-px")}
    />
  );
}

function TierNumber({ t, reached, big = false }: { t: number; reached: boolean; big?: boolean }) {
  return (
    <span
      className={
        "relative flex shrink-0 items-center justify-center rounded-full border font-bold " +
        (big ? "h-9 w-9 text-base " : "h-8 w-8 text-sm ") +
        (reached ? "border-gold bg-gold text-home-bg" : "border-gold/45 bg-[#1b1a33] text-gold")
      }
    >
      {t}
    </span>
  );
}

function PageArrow({ dir, disabled, onClick }: { dir: "left" | "right"; disabled: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={dir === "left" ? "Previous tiers" : "Next tiers"}
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-gold/45 bg-white/5 text-gold backdrop-blur-md transition-colors hover:bg-white/15 disabled:opacity-25"
    >
      {dir === "left" ? <IconChevronLeft size={26} aria-hidden /> : <IconChevronRight size={26} aria-hidden />}
    </button>
  );
}

function TierNode({
  kind,
  state,
  premium = false,
  big = false,
  onClaim,
}: {
  kind: SeasonRewardKind;
  state: NodeState;
  premium?: boolean;
  big?: boolean;
  onClaim: () => void;
}) {
  const claimable = state === "claimable";
  const isDivine = kind === "divine_fragment";
  const ring =
    state === "claimable"
      ? "border-gold bg-gold/20 shadow-[0_0_14px_rgba(227,181,16,.6)] cursor-pointer"
      : state === "claimed"
        ? "border-cream/25 bg-black/25 opacity-70"
        : state === "needs_premium"
          ? "border-violet-300/45 bg-[#131222]/45 opacity-80"
          : "border-cream/25 bg-[#131222]/45 opacity-60";
  return (
    <button
      type="button"
      onClick={claimable ? onClaim : undefined}
      disabled={!claimable}
      // The Divine fragment tier paints a divine-gold widget (over the state opacity).
      style={isDivine ? { background: DIVINE_GOLD, borderColor: "#ffe49a", boxShadow: "0 0 16px rgba(255,213,94,.6)" } : undefined}
      className={
        "relative flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border-2 transition-shadow " +
        (big ? "h-[clamp(5rem,14vh,7.5rem)] w-[clamp(5rem,14vh,7.5rem)] " : "h-16 w-16 ") +
        (premium ? "ring-1 ring-violet-400/40 " : "") +
        ring
      }
    >
      <RewardIcon kind={kind} big={big} />
      {state === "claimed" && (
        <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/50">
          <IconCheck size={big ? 30 : 22} className="text-green-300" aria-hidden />
        </span>
      )}
      {state === "needs_premium" && (
        <span className={"absolute right-1 top-1 " + (kind === "divine_fragment" ? "text-[#3a2c08]" : "text-violet-300")}>
          <IconLock size={big ? 14 : 12} aria-hidden />
        </span>
      )}
    </button>
  );
}

function RewardIcon({ kind, big }: { kind: SeasonRewardKind; big: boolean }) {
  if (kind === "divine_fragment") {
    return (
      <>
        <SoulShardIcon size={big ? 42 : 24} />
        <span className={(big ? "text-[10px]" : "text-[8px]") + " font-bold text-[#3a2c08]"}>Divine</span>
      </>
    );
  }
  if (kind === "fragment") {
    return (
      <>
        <SoulShardIcon size={big ? 42 : 22} />
        <span className={(big ? "text-[10px]" : "text-[8px]") + " font-semibold text-cream/75"}>Fragment</span>
      </>
    );
  }
  if (kind === "lp") {
    return (
      <>
        <LifeProficiencyIcon size={big ? 38 : 20} />
        <span className={(big ? "text-[11px]" : "text-[9px]") + " font-semibold text-violet-300"}>100</span>
      </>
    );
  }
  return (
    <>
      <ManoIcon size={big ? 38 : 20} />
      <span className={(big ? "text-[11px]" : "text-[9px]") + " font-semibold text-gold"}>10</span>
    </>
  );
}

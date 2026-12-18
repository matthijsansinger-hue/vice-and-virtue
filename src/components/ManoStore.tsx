"use client";

import { useEffect, useState } from "react";
import { convertManoToLp, type AccountEconomy } from "@/lib/economy";
import {
  MANO_PACKAGES,
  MANO_TO_LP_TIERS,
  FOUNDER_PACK_ID,
  FOUNDER_PACK_EUR,
  FOUNDER_PACK_ORIGINAL_EUR,
  FOUNDER_PACK_SALE_PCT,
  formatEur,
  manoPerEur,
} from "@/lib/monetization";
import { isSteamClient, steamPurchase } from "@/lib/steam";
import { ManoIcon, LifeProficiencyIcon } from "./CurrencyIcons";

// The premium store. Real-money purchases (the Founder Pack + Mano packages)
// run ONLY through the Steam client (Steam Microtransactions) — the public
// website never sells them, it shows a "Steam version" note instead. The
// Mano→LP converter is an in-game spend and stays everywhere (still needs its
// convert_mano_to_lp RPC).

// Shown on the website wherever a real-money buy would be.
function SteamOnlyNote() {
  return (
    <p className="rounded-lg border border-cream/15 bg-black/20 px-3 py-2.5 text-sm text-cream/60">
      Mano is purchased in the{" "}
      <span className="text-cream">Steam version</span> of the game.
    </p>
  );
}

// Why a Steam purchase didn't go through. Collapsing every failure into one
// "coming soon" line hid real errors (and told a user who simply cancelled that
// the store doesn't exist), so each reason gets its own message.
function purchaseMessage(reason?: string): string {
  switch (reason) {
    case "cancelled":
      return "Purchase cancelled.";
    case "signed_out":
      return "Log in first — purchases are credited to your account.";
    case "steam_unavailable":
      return "Steam isn’t running, or this copy isn’t linked to your Steam account. Start the game through Steam and try again.";
    case "no_appid":
    case "no_backend":
      return "Steam purchases aren’t live yet — coming soon.";
    case "bad_package":
      return "That package is unavailable.";
    case "init":
    case "init_failed":
      return "Steam couldn’t start the purchase. Please try again.";
    case "finalize":
    case "finalize_failed":
      return "Steam couldn’t complete the purchase. If you were charged, contact support with your order id.";
    case "credit":
      return "Payment went through but crediting failed — contact support and we’ll sort it out.";
    default:
      return "Something went wrong with the purchase. Please try again.";
  }
}

// Featured one-time Founder (Pioneer) Pack — real-money bundle, on launch sale.
export function FounderPack({
  econ,
  onPurchased,
}: {
  econ: AccountEconomy | null;
  onPurchased?: () => void;
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [steam, setSteam] = useState(false);
  useEffect(() => setSteam(isSteamClient()), []);
  const ownsFounder = (econ?.ownedColors ?? []).includes("pioneer");

  async function buy() {
    setBusy(true);
    setNotice(null);
    const res = await steamPurchase(FOUNDER_PACK_ID);
    setBusy(false);
    if (res.ok) {
      setNotice("Purchase complete — enjoy your Pioneer Pack!");
      onPurchased?.();
    } else {
      setNotice(purchaseMessage(res.reason));
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      {notice && (
        <p className="mb-3 rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-gold">
          {notice}
        </p>
      )}
      <div className="overflow-hidden rounded-2xl border-2 border-gold bg-black/30 shadow-[0_0_18px_rgba(227,181,16,.22)]">
        {/* (2026-12-18) The pack's banner + name colour were retired with
            the banner rework (migration 163): it's LP + Mano now, so the
            header no longer shows the old Pioneer banner picture. */}
        <div
          className="relative flex h-28 items-center justify-center gap-6"
          style={{
            background:
              "radial-gradient(ellipse 60% 90% at 50% 60%, rgba(227,181,16,.32), rgba(227,181,16,0)), linear-gradient(170deg,#302c63,#171538)",
          }}
        >
          <LifeProficiencyIcon size={44} />
          <ManoIcon size={44} />
          <span className="absolute left-3 top-2 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-widest text-gold">
            Founder Pack
          </span>
          {/* Gold launch-sale flag, top-right. */}
          <span className="absolute right-3 top-2 rounded-full bg-gradient-to-b from-[#fff3c4] to-gold px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-widest text-home-bg shadow-[0_0_14px_rgba(227,181,16,.8)] ring-1 ring-[#fff7d6]/70">
            {FOUNDER_PACK_SALE_PCT}% sale
          </span>
        </div>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-gold">Pioneer Pack</h2>
            <ul className="mt-1 space-y-1 text-sm text-cream/75">
              <li className="flex items-center gap-1.5"><span aria-hidden>&bull;</span> 4000 <LifeProficiencyIcon size={15} /></li>
              <li className="flex items-center gap-1.5"><span aria-hidden>&bull;</span> 1000 <ManoIcon size={15} /></li>
            </ul>
          </div>
          {ownsFounder ? (
            <span className="shrink-0 self-start rounded-lg border border-gold/40 px-4 py-2 text-sm font-semibold text-cream/70 sm:self-auto">
              Owned
            </span>
          ) : steam ? (
            <button
              onClick={buy}
              disabled={busy}
              className="inline-flex shrink-0 items-baseline gap-1.5 self-start rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-home-bg transition-opacity hover:opacity-90 disabled:opacity-50 sm:self-auto"
            >
              <span className="text-xs text-home-bg/55 line-through">{formatEur(FOUNDER_PACK_ORIGINAL_EUR)}</span>
              {busy ? "…" : formatEur(FOUNDER_PACK_EUR)}
            </button>
          ) : (
            <span className="shrink-0 self-start rounded-lg border border-cream/20 px-4 py-2 text-center text-xs font-semibold text-cream/60 sm:max-w-[12rem] sm:self-auto">
              Available in the Steam version
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// Buy Mano with real money (Steam only) + convert Mano → LP. Bottom of the Shop.
export function GetMano({
  econ,
  onPurchased,
}: {
  econ: AccountEconomy | null;
  onPurchased?: () => void;
}) {
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [steam, setSteam] = useState(false);
  useEffect(() => setSteam(isSteamClient()), []);
  const mano = econ?.mano ?? 0;
  // Mano-per-€ of the smallest package, so bigger ones can show their bonus %.
  const baseRate = manoPerEur(MANO_PACKAGES[0]);

  async function buy(id: string) {
    setBusy(id);
    setNotice(null);
    const res = await steamPurchase(id);
    setBusy(null);
    if (res.ok) {
      setNotice("Purchase complete — Mano added!");
      onPurchased?.();
    } else {
      setNotice(purchaseMessage(res.reason));
    }
  }

  async function convert(manoAmount: number) {
    setBusy("convert-" + manoAmount);
    setNotice(null);
    try {
      const res = await convertManoToLp(manoAmount);
      if (res.ok) {
        setNotice(`Converted ${res.mano} Mano into ${res.lp} LP.`);
        onPurchased?.();
      } else {
        setNotice(
          res.reason === "insufficient_mano"
            ? "You don't have enough Mano for that."
            : "Conversion failed. Please try again."
        );
      }
    } catch {
      setNotice("Conversion failed. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <h1 className="text-2xl font-semibold text-gold">Get Mano</h1>

      {notice && (
        <p className="mt-3 rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-gold">
          {notice}
        </p>
      )}

      {/* Mano packages — real money → Mano. Steam client only. */}
      <h2 className="mt-4 text-sm font-semibold uppercase tracking-widest text-cream/60">
        Buy Mano
      </h2>
      {steam ? (
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {MANO_PACKAGES.map((pkg, i) => {
            const bonus = Math.round((manoPerEur(pkg) / baseRate - 1) * 100);
            const best = i === MANO_PACKAGES.length - 1;
            return (
              <div
                key={pkg.id}
                className={
                  "relative flex flex-col items-center gap-2 rounded-xl border bg-black/20 p-3 text-center " +
                  (best ? "border-gold shadow-[0_0_14px_rgba(227,181,16,.25)]" : "border-cream/15")
                }
              >
                {best && (
                  <span className="absolute -top-2 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-home-bg">
                    Best value
                  </span>
                )}
                <span className="mt-1 flex items-center gap-1.5 text-lg font-bold text-cream">
                  <ManoIcon size={18} /> {pkg.mano}
                </span>
                {bonus > 0 ? (
                  <span className="text-[11px] font-semibold text-green-300">+{bonus}% value</span>
                ) : (
                  <span className="text-[11px] text-cream/40">&nbsp;</span>
                )}
                <button
                  onClick={() => buy(pkg.id)}
                  disabled={busy !== null}
                  className="mt-0.5 w-full rounded-md bg-gold py-1.5 text-sm font-semibold text-home-bg transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {busy === pkg.id ? "…" : formatEur(pkg.eur)}
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="mt-2">
          <SteamOnlyNote />
        </div>
      )}

      {/* Mano → LP conversion (in-game spend; available everywhere). */}
      <h2 className="mt-6 text-sm font-semibold uppercase tracking-widest text-cream/60">
        Convert to LP
      </h2>
      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {MANO_TO_LP_TIERS.map((tier, i) => {
          const best = i === MANO_TO_LP_TIERS.length - 1;
          const afford = mano >= tier.mano;
          return (
            <div
              key={tier.mano}
              className={
                "relative flex flex-col items-center gap-2 rounded-xl border bg-black/20 p-3 text-center " +
                (best ? "border-soul/60 shadow-[0_0_14px_rgba(125,224,240,.22)]" : "border-cream/15")
              }
            >
              {best && (
                <span className="absolute -top-2 rounded-full bg-soul px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#06363f]">
                  Best rate
                </span>
              )}
              <span className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-cream">
                {tier.mano} <ManoIcon size={15} />
                <span aria-hidden className="text-cream/45">&rarr;</span>
                {tier.lp} <LifeProficiencyIcon size={15} />
              </span>
              <button
                onClick={() => convert(tier.mano)}
                disabled={!afford || busy !== null}
                className="mt-0.5 w-full rounded-md bg-soul py-1.5 text-sm font-semibold text-[#06363f] transition-opacity hover:opacity-90 disabled:opacity-40"
                title={afford ? "Convert" : `Need ${tier.mano} Mano`}
              >
                {busy === "convert-" + tier.mano
                  ? "Converting…"
                  : afford
                    ? "Convert"
                    : `Need ${tier.mano}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

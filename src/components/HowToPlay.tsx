"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react";
import { heading } from "@/components/ui/royal";

// How to play (Settings in the hub): a slideshow of real screenshots, one per
// phase in the order a game goes, with a title and one short line each.
// Matthijs (2026-12-13): "It should just be a slideshow with screenshots of all
// the phases with a minimum amount of text. Also completely remove all the
// roles from it and other texts". It replaced RulesGuide + Walkthrough.
//
// Each slide has two pictures in public/how-to-play: <id>-pc.webp (1800×1012,
// landscape screens) and <id>-phone.webp (780×1400, portrait screens). When a
// phase's screen changes, its pictures need retaking (and ART_V bumping).

const ART_V = 1;

const SLIDES: { id: string; title: string; line: string }[] = [
  { id: "role-select", title: "Choose your role", line: "You're a Vice or a Virtue. Keep it secret." },
  { id: "role-action", title: "Role action", line: "Use your ability on someone." },
  { id: "what-happened", title: "What happened", line: "See who walked to whom." },
  { id: "quiz", title: "The Quiz", line: "Take Soul Energy or a clue." },
  { id: "outreach", title: "Outreach", line: "Talk in private. Lying is allowed." },
  { id: "market", title: "The Market", line: "Spend your Soul Energy on potions." },
  { id: "charges", title: "The docket", line: "Put Soul Energy on who should stand trial." },
  { id: "trial", title: "The trial", line: "Show proof, real or forged." },
  { id: "verdict", title: "The verdict", line: "Guilty means prison." },
  { id: "winning", title: "Winning", line: "You win when the other camp is dead or in prison." },
];

function Shot({ id, alt }: { id: string; alt: string }) {
  return (
    <picture>
      <source media="(orientation: landscape)" srcSet={`/how-to-play/${id}-pc.webp?v=${ART_V}`} />
      <img
        src={`/how-to-play/${id}-phone.webp?v=${ART_V}`}
        alt={alt}
        draggable={false}
        className="block h-full w-full select-none object-cover"
      />
    </picture>
  );
}

export function HowToPlay({ onClose }: { onClose: () => void }) {
  // The slide, and which way we came (it slides in from that side).
  const [[i, dir], setAt] = useState<[number, number]>([0, 1]);
  const rootRef = useRef<HTMLDivElement>(null);
  const slide = SLIDES[i];
  const isLast = i === SLIDES.length - 1;

  const go = useCallback((to: number) => {
    setAt(([from, was]) => {
      const next = Math.min(SLIDES.length - 1, Math.max(0, to));
      return next === from ? [from, was] : [next, next > from ? 1 : -1];
    });
  }, []);

  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
      else if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, i, onClose]);

  const side =
    "flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-xl px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream sm:min-w-[7.5rem] " +
    heading;

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={rootRef}
        role="dialog"
        aria-modal="true"
        aria-label="How to play"
        tabIndex={-1}
        className="castle-void-bg fixed inset-0 z-50 flex h-dvh flex-col overflow-hidden px-4 pb-4 pt-3 text-cream outline-none sm:px-8 sm:pb-5"
      >
        <header className="flex shrink-0 items-center justify-between">
          <h1 className={`text-sm uppercase tracking-[0.2em] text-gold ${heading}`}>How to play</h1>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="night-glass-chip flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-gold/40 text-cream transition-colors hover:text-gold focus-visible:outline-2 focus-visible:outline-gold"
          >
            <IconX size={20} aria-hidden />
          </button>
        </header>

        {/* The picture: as big as fits, whatever the window's shape. */}
        <div className="my-3 grid min-h-0 flex-1 place-items-center [--shot:0.5571] [container-type:size] landscape:[--shot:1.7787]">
          <div
            className="relative overflow-hidden rounded-xl border-2 border-gold/60 bg-[#080520] shadow-[0_14px_44px_rgba(0,0,0,.6)]"
            style={{ width: "min(100cqw, calc(100cqh * var(--shot)))", aspectRatio: "var(--shot)" }}
          >
            <AnimatePresence initial={false} custom={dir}>
              <motion.div
                key={slide.id}
                custom={dir}
                variants={{
                  enter: (d: number) => ({ x: `${d * 100}%` }),
                  show: { x: 0 },
                  exit: (d: number) => ({ x: `${d * -100}%` }),
                }}
                initial="enter"
                animate="show"
                exit="exit"
                transition={{ type: "tween", duration: 0.32, ease: [0.22, 0.8, 0.3, 1] }}
                // Swipe on a phone.
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.5}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -50 || info.velocity.x < -400) go(i + 1);
                  else if (info.offset.x > 50 || info.velocity.x > 400) go(i - 1);
                }}
                className="absolute inset-0 touch-pan-y"
              >
                <Shot id={slide.id} alt={`A screenshot of ${slide.title}`} />
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* The next picture, fetched ahead. */}
        {!isLast && (
          <div hidden>
            <Shot id={SLIDES[i + 1].id} alt="" />
          </div>
        )}

        <footer className="mx-auto grid w-full max-w-4xl shrink-0 grid-cols-2 items-center gap-x-3 gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
          <div
            aria-live="polite"
            className="col-span-2 text-center [text-shadow:0_1px_6px_rgba(0,0,0,.9)] sm:col-span-1 sm:col-start-2 sm:row-start-1"
          >
            <h2 className={`text-xl font-semibold text-gold sm:text-2xl ${heading}`}>{slide.title}</h2>
            <p className="mt-0.5 text-sm sm:text-base">{slide.line}</p>
            <div className="mt-1 flex justify-center">
              {SLIDES.map((s, n) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => go(n)}
                  aria-label={s.title}
                  aria-current={n === i ? "step" : undefined}
                  className="group flex h-6 w-5 cursor-pointer items-center justify-center focus-visible:outline-2 focus-visible:outline-gold"
                >
                  <span
                    className={
                      "h-2 rounded-full transition-all " +
                      (n === i ? "w-4 bg-gold" : "w-2 bg-cream/35 group-hover:bg-cream/60")
                    }
                  />
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => go(i - 1)}
            disabled={i === 0}
            className={`${side} night-glass-chip border border-gold/40 text-cream transition-opacity disabled:cursor-default disabled:opacity-30 sm:col-start-1 sm:row-start-1`}
          >
            <IconChevronLeft size={18} aria-hidden />
            Back
          </button>
          <button
            type="button"
            onClick={() => (isLast ? onClose() : go(i + 1))}
            className={`${side} bg-gold text-home-bg transition-[filter] hover:brightness-110 sm:col-start-3 sm:row-start-1`}
          >
            {isLast ? (
              "Done"
            ) : (
              <>
                Next
                <IconChevronRight size={18} aria-hidden />
              </>
            )}
          </button>
        </footer>
      </div>
    </MotionConfig>
  );
}

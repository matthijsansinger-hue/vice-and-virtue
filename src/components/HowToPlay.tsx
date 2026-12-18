"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react";
import { heading } from "@/components/ui/royal";

// How to play (Settings in the hub): a slideshow of real screenshots, one per
// phase in the order a game goes, with a title and two short sentences each.
// Matthijs (2026-12-13): "It should just be a slideshow with screenshots of all
// the phases with a minimum amount of text. Also completely remove all the
// roles from it and other texts"; then "make the sentences a little bit longer
// per slide and put them in a more visible location then there at the bottom".
// So the text is large, beside the picture on a landscape screen and above it on
// a portrait one.
//
// Each slide has two pictures in public/how-to-play: <id>-pc.webp (1800×1012,
// landscape screens) and <id>-phone.webp (780×1400, portrait screens). When a
// phase's screen changes, its pictures need retaking (and ART_V bumping).

const ART_V = 3;

const SLIDES: { id: string; title: string; line: string }[] = [
  {
    id: "role-select",
    title: "Choose your role",
    line: "You play for the Vices or the Virtues. Pick your secret role, and don't let the other side find out who you are.",
  },
  {
    id: "role-action",
    title: "Role action",
    line: "Use your ability on another player, in secret. It costs Soul Energy, so choose your moment.",
  },
  {
    id: "what-happened",
    title: "What happened",
    line: "Everyone who used an ability walks over to the player they used it on. You also see who was killed or sent to the hospital.",
  },
  {
    id: "quiz",
    title: "The Quiz",
    line: "Take 100 Soul Energy, or give it up for a clue about two other players. Nobody sees what you pick.",
  },
  {
    id: "outreach",
    title: "Outreach",
    line: "Chat in private to find out who you can trust. You're allowed to lie, but everyone sees who you talk to.",
  },
  {
    id: "market",
    title: "The Market",
    line: "Spend your Soul Energy on potions that attack, protect or reveal something. Nobody sees what you buy.",
  },
  {
    id: "charges",
    title: "The docket",
    line: "Think someone is on the other side? Put Soul Energy on their poster. The player with the most goes on trial.",
  },
  {
    id: "trial",
    title: "The trial",
    line: "The accusers show their proof, which can be real or forged. Then the accused can answer with proof of their own.",
  },
  {
    id: "verdict",
    title: "The verdict",
    line: "Vote guilty or not guilty. If guilty wins, the accused goes to prison. Then a new day begins.",
  },
  {
    id: "winning",
    title: "Winning",
    line: "The days go on until one side is beaten. You win when everyone on the other side is dead or in prison.",
  },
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

  const button =
    "flex h-11 w-28 cursor-pointer items-center justify-center gap-1 rounded-xl font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream landscape:w-auto landscape:max-w-[10rem] landscape:flex-1 " +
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

        {/* Portrait: text, picture, buttons under each other. Landscape: the text
            and the buttons in a column left of the picture. */}
        <div className="mt-1 grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)_auto] gap-y-3 landscape:mt-3 landscape:grid-cols-[clamp(14rem,23vw,24rem)_minmax(0,1fr)] landscape:grid-rows-[minmax(0,1fr)_auto_auto_minmax(0,1fr)] landscape:gap-x-6 landscape:gap-y-0 lg:landscape:gap-x-10">
          {/* Every slide's text in the same spot (only this one's is visible), so
              the picture and the buttons hold still from slide to slide. */}
          <div
            aria-hidden
            className="mx-auto grid max-w-xl text-center [text-shadow:0_1px_8px_rgba(0,0,0,.95)] landscape:col-start-1 landscape:row-start-2 landscape:mx-0 landscape:text-left"
          >
            {SLIDES.map((s, n) => (
              <div
                key={s.id}
                className={
                  "[grid-area:1/1] " +
                  (n === i ? "opacity-100 transition-opacity duration-300" : "invisible opacity-0")
                }
              >
                <h2
                  className={`text-balance text-2xl font-semibold leading-tight text-gold sm:text-4xl landscape:text-[clamp(1.375rem,2.3vw,2.5rem)] ${heading}`}
                >
                  {s.title}
                </h2>
                <p className="mt-1 text-balance text-base leading-snug sm:mt-2 sm:text-xl landscape:text-[clamp(0.95rem,1.3vw,1.5rem)] landscape:text-pretty landscape:leading-normal lg:landscape:mt-4">
                  {s.line}
                </p>
              </div>
            ))}
          </div>
          <p aria-live="polite" className="sr-only">
            {slide.title}. {slide.line}
          </p>

          {/* The picture: as big as fits, whatever the window's shape. */}
          <div className="grid min-h-0 place-items-center [--shot:0.5571] [container-type:size] landscape:col-start-2 landscape:row-span-4 landscape:row-start-1 landscape:[--shot:1.7787]">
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

          <nav
            aria-label="Slides"
            className="flex items-center justify-between gap-3 landscape:col-start-1 landscape:row-start-3 landscape:mt-4 landscape:flex-wrap landscape:justify-start lg:landscape:mt-8"
          >
            <button
              type="button"
              onClick={() => go(i - 1)}
              disabled={i === 0}
              className={`${button} night-glass-chip border border-gold/40 text-cream transition-opacity disabled:cursor-default disabled:opacity-30`}
            >
              <IconChevronLeft size={18} aria-hidden />
              Back
            </button>
            <span className="text-sm tabular-nums text-cream/80 sm:hidden">
              {i + 1} / {SLIDES.length}
            </span>
            <div className="hidden sm:flex landscape:order-first landscape:-ml-0.5 landscape:w-full">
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
            <button
              type="button"
              onClick={() => (isLast ? onClose() : go(i + 1))}
              className={`${button} bg-gold text-home-bg transition-[filter] hover:brightness-110`}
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
          </nav>
        </div>

        {/* The next picture, fetched ahead. */}
        {!isLast && (
          <div hidden>
            <Shot id={SLIDES[i + 1].id} alt="" />
          </div>
        )}
      </div>
    </MotionConfig>
  );
}

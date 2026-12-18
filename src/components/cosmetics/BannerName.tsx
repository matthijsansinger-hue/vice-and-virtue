// A player's name inside a banner. It is never cut off: a long name first gets
// a slightly smaller letter, then goes onto two lines, split at the best spot
// ("A_Very_Long / Name_020"). Plain CSS does the choosing, so it's right at any
// width without measuring: the letter is the biggest of "all on one line" and
// "on two lines", and the line only breaks where we put a <wbr>.

import { NAME_STYLE } from "@/lib/levelColors";
import { u } from "./NameBanner";

// Roughly how wide a letter is, in em, for a semi-bold system font (a little
// generous, so a name that is said to fit does).
function letterEm(c: string): number {
  if (/[ijl.,:;'!|I ]/.test(c)) return 0.32;
  if (/[frt()[\]\-]/.test(c)) return 0.42;
  if (/[mwMW@%&]/.test(c)) return 0.98;
  if (/_/.test(c)) return 0.46;
  if (/[a-z0-9]/.test(c)) return 0.6;
  if (/[\u0000-\u024f]/.test(c)) return 0.7;
  return 1.05;
}
const textEm = (s: string) => [...s].reduce((sum, c) => sum + letterEm(c), 0);

// Where to break the name: as even as possible, with a strong preference for a
// spot that reads well (after _ - . or a space, before a capital or a number).
function split(letters: string[], noteEm: number): { at: number; em: number } {
  let best = { at: letters.length, em: Infinity, cost: Infinity };
  for (let i = 1; i <= letters.length; i++) {
    if (i === letters.length && !noteEm) break;
    const em = Math.max(textEm(letters.slice(0, i).join("")), textEm(letters.slice(i).join("")) + noteEm);
    const before = letters[i - 1];
    const after = letters[i];
    const good =
      after === undefined ||
      /[_\-. ]/.test(before) ||
      (/[a-z]/.test(before) && /[A-Z0-9]/.test(after)) ||
      after === "(";
    const cost = em * (good ? 0.72 : 1);
    if (cost < best.cost) best = { at: i, em, cost };
  }
  return best;
}

export function BannerName({
  name,
  note,
  room,
  one = 32,
  two = 27,
  className = "",
}: {
  name: string;
  note?: string; // small and quiet, after the name ("(you)")
  room: string; // the width it can use, as a CSS length
  one?: number; // the letter size on one line, in art units
  two?: number; // the biggest letter size on two lines
  className?: string;
}) {
  const letters = [...name];
  const noteEm = note ? 0.4 + 0.8 * textEm(note) : 0;
  const { at, em } = split(letters, noteEm);
  const oneLine = `min(${u(one)}, ${room} / ${(textEm(name) + noteEm).toFixed(2)})`;
  const twoLines = `min(${u(two)}, ${room} / ${em.toFixed(2)})`;
  const a = letters.slice(0, at).join("");
  const b = letters.slice(at).join("");
  return (
    <span
      className={`block font-semibold leading-[1.1] ${className}`}
      style={{ fontSize: Number.isFinite(em) ? `max(${oneLine}, ${twoLines})` : oneLine, ...NAME_STYLE }}
    >
      <span className="whitespace-nowrap">{a}</span>
      {(b || note) && (
        <>
          {b ? <wbr /> : " "}
          <span className="whitespace-nowrap">
            {b}
            {note && <span className={`text-[0.8em] font-normal opacity-85 ${b ? "ml-[0.4em]" : ""}`}>{note}</span>}
          </span>
        </>
      )}
    </span>
  );
}

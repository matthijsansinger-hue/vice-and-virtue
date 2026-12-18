"use client";

// Main-menu background music (2026-12-02): "Vice & Virtue 1"
// (public/music/main-menu.mp3, 320 kbps, ~3:42), looping on the hub only.
//
// One <audio> element for the whole session (module singleton), so leaving
// the hub for a game and coming back resumes the song where it was. Its sound
// goes through the shared Web Audio context (lib/sound.ts) into a gain node:
// that's what sets the volume and does the fades, and it works on iOS, where
// <audio>.volume is read-only. Browsers block sound until the player has
// tapped something, so the hub tries on arrival and again on the first tap
// or key press. preload="none": nothing downloads until it should play.
//
// The player sets the level in Settings, 0 to 100 (2026-12-18; it was an on/off
// switch). 0 stops the song.

import { useEffect } from "react";
import { audioContext } from "./sound";
import { useStoredString } from "./useStoredString";

// "0".."100"; "off" / "on" are what the old switch saved.
export const MUSIC_PREF_KEY = "vv_music";
const DEFAULT_LEVEL = 50;

const SRC = "/music/main-menu.mp3?v=1";
const FADE_IN_S = 1.5;
const FADE_OUT_S = 0.4;
const SLIDE_S = 0.08; // follows the slider, without clicks

let audio: HTMLAudioElement | null = null;
let gain: GainNode | null = null; // null → no Web Audio; fall back to audio.volume
let pauseTimer: ReturnType<typeof setTimeout> | null = null;
let volume = volumeOf(DEFAULT_LEVEL); // the level the song plays at

// Slider level (0-100) -> gain. Curved, because ears aren't linear: 100 is the
// file at full volume and 50 is 0.35, how loud the song always was.
function volumeOf(level: number): number {
  return Math.pow(Math.max(0, Math.min(100, level)) / 100, 1.5);
}

function parseLevel(pref: string | null): number {
  if (pref === "off") return 0;
  const n = pref === null || pref === "" ? NaN : Number(pref);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : DEFAULT_LEVEL;
}

function element(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio();
    audio.src = SRC;
    audio.loop = true;
    audio.preload = "none";
    const c = audioContext();
    try {
      if (c) {
        const source = c.createMediaElementSource(audio);
        gain = c.createGain();
        gain.gain.value = 0;
        source.connect(gain).connect(c.destination);
      }
    } catch {
      gain = null;
    }
    // Without Web Audio the element's own volume is the level (no fades).
    audio.volume = gain ? 1 : 0;
  }
  return audio;
}

// Ramp the level (Web Audio) or the element volume (fallback) to `to`.
function fade(to: number, seconds: number) {
  const c = audioContext();
  if (gain && c) {
    const g = gain.gain;
    g.cancelScheduledValues(c.currentTime);
    g.setValueAtTime(g.value, c.currentTime);
    g.linearRampToValueAtTime(to, c.currentTime + seconds);
  } else if (audio) {
    audio.volume = Math.max(0, Math.min(1, to));
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// A function, so TypeScript re-reads the state after an await.
const running = (c: AudioContext) => c.state === "running";

// Every start/stop takes a new turn; an older start that's still waiting
// (e.g. the try on arrival, while a tap already started it) then backs off
// instead of pausing or fading what the newer call did.
let turn = 0;

// Start (or resume) the music. Resolves true once it's actually audible;
// false when the browser still wants a tap first. Called from inside a tap,
// it asks for playback and the audio context SYNCHRONOUSLY (iOS only grants
// them within the tap itself), and only then awaits.
export async function startMenuMusic(): Promise<boolean> {
  const mine = ++turn;
  if (pauseTimer) {
    clearTimeout(pauseTimer);
    pauseTimer = null;
  }
  const a = element();
  const c = audioContext(); // also asks a suspended context to resume
  const playing = a.paused ? a.play() : Promise.resolve();
  try {
    await playing;
  } catch {
    return false; // autoplay blocked — the first tap will retry
  }
  if (mine !== turn) return false; // a newer start/stop is in charge
  if (gain && c && !running(c)) {
    // Before any tap this never resolves, so don't wait on it for long.
    await Promise.race([c.resume().catch(() => {}), sleep(300)]);
    if (mine !== turn) return false;
    if (!running(c)) {
      a.pause(); // don't run on silently; the first tap restarts it
      return false;
    }
  }
  fade(volume, FADE_IN_S);
  return true;
}

// Fade out and pause (keeps the position).
export function stopMenuMusic(): void {
  turn++; // cancels any start still waiting
  if (!audio || audio.paused) return;
  fade(0, FADE_OUT_S);
  if (pauseTimer) clearTimeout(pauseTimer);
  pauseTimer = setTimeout(() => {
    pauseTimer = null;
    audio?.pause();
  }, FADE_OUT_S * 1000 + 50);
}

// The music level, 0 to 100 (Settings).
export function useMusicLevel(): [number, (level: number) => void] {
  const [pref, setPref] = useStoredString(MUSIC_PREF_KEY);
  return [parseLevel(pref), (level: number) => setPref(String(Math.round(level)))];
}

// Mount on the hub: plays while the hub is open and the level isn't 0.
export function useMenuMusic(): void {
  const [level] = useMusicLevel();
  const on = level > 0;
  // Before the effect below, so a start already uses the right level; while it
  // plays, the sound follows the slider.
  useEffect(() => {
    volume = volumeOf(level);
    if (level > 0 && audio && !audio.paused && !pauseTimer) fade(volume, SLIDE_S);
  }, [level]);
  useEffect(() => {
    if (!on) {
      stopMenuMusic();
      return;
    }
    const events = ["pointerdown", "keydown", "touchend"] as const;
    const remove = () => events.forEach((e) => document.removeEventListener(e, kick, true));
    function kick() {
      void startMenuMusic().then((ok) => {
        if (ok) remove();
      });
    }
    events.forEach((e) => document.addEventListener(e, kick, true));
    kick(); // plays right away if the browser already allows it

    // A hidden tab stays quiet.
    const onVisibility = () => {
      if (document.hidden) stopMenuMusic();
      else kick();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      remove();
      document.removeEventListener("visibilitychange", onVisibility);
      stopMenuMusic();
    };
  }, [on]);
}

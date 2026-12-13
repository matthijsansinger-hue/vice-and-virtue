// A new account gets to see the How to play slideshow once, by itself, the first
// time it's signed in (Matthijs, 2026-12-13: "immediately when someone makes an
// account they get to see the How to play slideshow").
//
// The note lives on the account itself (Supabase user metadata, `how_to_play`):
// sign-up writes "pending" (auth.ts signUp / setUsername), closing the slideshow
// writes "seen". So it works on whichever device the confirmation link is
// opened, shows once per account, and accounts from before this never get it.

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

const isPending = (user: User | null | undefined) => user?.user_metadata?.how_to_play === "pending";

// This device remembers it too: the next page may load before the account is
// updated, and other open tabs close theirs when this is written.
const seenKey = (userId: string) => `vv_howto_seen_${userId}`;
function seenHere(userId: string): boolean {
  try {
    return localStorage.getItem(seenKey(userId)) !== null;
  } catch {
    return false;
  }
}

async function saveSeen() {
  try {
    await supabase.auth.updateUser({ data: { how_to_play: "seen" } });
  } catch {
    /* tried again on the next visit; this device already knows */
  }
}

export function useFirstHowToPlay(): { open: boolean; close: () => void } {
  const [open, setOpen] = useState(false);
  const userRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;

    async function check(user: User | null) {
      if (!user || !isPending(user)) return;
      if (seenHere(user.id)) {
        void saveSeen();
        return;
      }
      // The saved session can be older than the account (seen on another device).
      const { data } = await supabase.auth.getUser();
      if (!active || data.user?.id !== user.id || !isPending(data.user) || seenHere(user.id)) return;
      userRef.current = user.id;
      setOpen(true);
    }

    // Fires at once with the current session, and again when the confirmation
    // link or a login brings one. Supabase calls have to wait for the callback
    // to return, hence the timeout.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => {
        if (active) check(session?.user ?? null).catch(() => {});
      }, 0);
    });

    const onStorage = (e: StorageEvent) => {
      if (userRef.current && e.key === seenKey(userRef.current)) setOpen(false);
    };
    window.addEventListener("storage", onStorage);

    return () => {
      active = false;
      sub.subscription.unsubscribe();
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    if (!userRef.current) return;
    try {
      localStorage.setItem(seenKey(userRef.current), "1");
    } catch {
      /* private mode: the account still remembers */
    }
    void saveSeen();
  }, []);

  return { open, close };
}

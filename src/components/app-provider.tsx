"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { BIBLE_VERSIONS, localToday, PLAN_BY_KEY, type ReadingApp } from "@/lib/plan";
import { PROMPT_MAX_MS, shouldPrompt, type PendingRead } from "@/lib/prompt";

export type Profile = {
  display_name: string | null;
  timezone: string;
  reminders_enabled: boolean;
  share_progress: boolean;
  reading_app: ReadingApp;
  bible_version: string;
};

const PENDING_KEY = "brp-logos-pending";

function readPending(): PendingRead | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as PendingRead;
    if (!value || typeof value.at !== "number" || typeof value.key !== "string" || typeof value.year !== "number") return null;
    return value;
  } catch {
    return null;
  }
}

function writePending(value: PendingRead | null) {
  if (value) localStorage.setItem(PENDING_KEY, JSON.stringify(value));
  else localStorage.removeItem(PENDING_KEY);
}

type AppState = {
  userId: string;
  email: string;
  profile: Profile;
  year: number;
  todayKey: string;
  done: ReadonlySet<string>;
  toggle: (dayKey: string) => void;
  saveProfile: (patch: Partial<Profile>) => Promise<boolean>;
  signOut: () => void;
  noteLogosOpen: (dayKey: string) => void;
};

const Ctx = createContext<AppState | null>(null);
export const useApp = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp must be used inside AppProvider");
  return v;
};

type Loaded = { userId: string; email: string; year: number; profile: Profile; done: Set<string> };

function asProfile(row: {
  display_name: string | null;
  timezone: string;
  reminders_enabled: boolean;
  share_progress: boolean;
  reading_app?: string;
  bible_version?: string;
}): Profile {
  return {
    display_name: row.display_name,
    timezone: row.timezone,
    reminders_enabled: row.reminders_enabled,
    share_progress: row.share_progress,
    reading_app: row.reading_app === "logos" ? "logos" : "gateway",
    bible_version: BIBLE_VERSIONS.some((v) => v.id === row.bible_version) ? row.bible_version! : "esv",
  };
}

export function AppProvider({
  children, onboarding,
}: {
  children: React.ReactNode;
  onboarding: React.ReactNode;
}) {
  const router = useRouter();
  const [userId, setUserId] = useState<{ id: string; email: string } | null>(null);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [today, setToday] = useState(() => localToday());
  const [prompt, setPrompt] = useState<PendingRead | null>(null);
  const openedAt = useRef(0);
  const leftPage = useRef(false);

  // Who is signed in?
  useEffect(() => {
    const sb = supabase();
    const apply = (user: { id: string; email?: string } | undefined) => {
      if (!user) {
        setUserId(null);
        router.replace("/login");
      } else setUserId((prev) => (prev?.id === user.id ? prev : { id: user.id, email: user.email ?? "" }));
    };
    sb.auth.getSession().then(({ data }) => apply(data.session?.user));
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => apply(session?.user));
    return () => sub.subscription.unsubscribe();
  }, [router]);

  // Roll over to the new day if the app is left open past midnight.
  useEffect(() => {
    const tick = () => setToday((t) => {
      const n = localToday();
      return n.key === t.key && n.year === t.year ? t : n;
    });
    const id = setInterval(tick, 60_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  // Load their profile and this year's progress.
  useEffect(() => {
    if (!userId) return;
    let stale = false;
    const sb = supabase();
    (async () => {
      const [profile, progress] = await Promise.all([
        sb.from("profiles").select("display_name, timezone, reminders_enabled, share_progress, reading_app, bible_version").eq("id", userId.id).single(),
        sb.from("reading_progress").select("day_key").eq("plan_year", today.year),
      ]);
      if (stale) return;
      if (profile.error || progress.error) {
        setError("We couldn't load your reading plan. Check your connection and reload.");
        return;
      }
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz && tz !== profile.data.timezone) {
        profile.data.timezone = tz;
        sb.from("profiles").update({ timezone: tz }).eq("id", userId.id).then(() => {});
      }
      setData({
        userId: userId.id,
        email: userId.email,
        year: today.year,
        profile: asProfile(profile.data),
        done: new Set(progress.data.map((r) => r.day_key)),
      });
    })();
    return () => {
      stale = true;
    };
  }, [userId, today.year]);

  const setDone = (key: string, on: boolean) =>
    setData((d) => {
      if (!d) return d;
      const done = new Set(d.done);
      if (on) done.add(key);
      else done.delete(key);
      return { ...d, done };
    });

  const toggle = useCallback(
    (key: string) => {
      if (!data) return;
      const on = !data.done.has(key);
      setDone(key, on);
      setError(null);
      const table = supabase().from("reading_progress");
      const request = on
        ? table.upsert({ user_id: data.userId, plan_year: data.year, day_key: key }, { ignoreDuplicates: true })
        : table.delete().eq("user_id", data.userId).eq("plan_year", data.year).eq("day_key", key);
      request.then(({ error }) => {
        if (!error) return;
        setDone(key, !on);
        setError("That change didn't save. Check your connection and try again.");
      });
    },
    [data],
  );

  const saveProfile = useCallback(
    async (patch: Partial<Profile>) => {
      if (!data) return false;
      const { error } = await supabase().from("profiles").update(patch).eq("id", data.userId);
      if (error) {
        setError("Your settings didn't save. Check your connection and try again.");
        return false;
      }
      setError(null);
      setData((d) => d && { ...d, profile: { ...d.profile, ...patch } });
      return true;
    },
    [data],
  );

  const noteLogosOpen = useCallback((key: string) => {
    if (!data || data.done.has(key)) return;
    const day = PLAN_BY_KEY.get(key);
    if (!day) return;
    writePending({ year: data.year, key, passage: day.passage, at: Date.now() });
  }, [data]);

  const dismissPrompt = (mark: boolean) => {
    const current = prompt;
    writePending(null);
    setPrompt(null);
    if (mark && current) toggle(current.key);
  };

  // Ask only when the page is visible again, 20 seconds to 6 hours after a Logos tap.
  useEffect(() => {
    if (!data) return;
    if (openedAt.current === 0) openedAt.current = Date.now();
    const look = () => {
      if (document.visibilityState === "hidden") {
        leftPage.current = true;
        return;
      }
      const pending = readPending();
      if (!pending || pending.year !== data.year) {
        if (pending) writePending(null);
        return;
      }
      const unread = !data.done.has(pending.key);
      if (!unread || Date.now() - pending.at > PROMPT_MAX_MS) {
        writePending(null);
        setPrompt(null);
        return;
      }
      // A tap in this visit does not ask until the reader leaves and comes back.
      const returned = leftPage.current || pending.at < openedAt.current;
      if (returned && shouldPrompt(pending, Date.now(), unread)) setPrompt(pending);
    };
    look();
    document.addEventListener("visibilitychange", look);
    window.addEventListener("focus", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("focus", look);
    };
  }, [data]);

  const value = useMemo<AppState | null>(
    () =>
      data && userId && data.userId === userId.id
        ? {
            userId: data.userId,
            email: data.email,
            profile: data.profile,
            year: data.year,
            todayKey: today.key,
            done: data.done,
            toggle,
            saveProfile,
            signOut: () => void supabase().auth.signOut(),
            noteLogosOpen,
          }
        : null,
    [data, userId, today.key, toggle, saveProfile, noteLogosOpen],
  );

  const banner = error && (
    <p role="alert" className="fixed inset-x-4 top-4 z-20 mx-auto max-w-md rounded-xl bg-ink px-4 py-3 text-center text-sm text-paper shadow-lg">
      {error}
    </p>
  );

  if (!value)
    return (
      <div className="grid min-h-screen place-items-center text-muted">
        {banner || <p className="font-serif text-lg">Opening your reading plan…</p>}
      </div>
    );

  return (
    <Ctx.Provider value={value}>
      {banner}
      {value.profile.display_name ? children : onboarding}
      {prompt && (
        <div className="fixed inset-0 z-30 grid place-items-end bg-ink/40 p-4 sm:place-items-center" role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="finished-title" className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-lg">
            <h2 id="finished-title" className="font-serif text-2xl">Finished {prompt.passage}?</h2>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button type="button" autoFocus onClick={() => dismissPrompt(true)} className="flex-1 rounded-xl bg-accent px-4 py-3.5 font-semibold text-on-accent">
                Mark as read
              </button>
              <button type="button" onClick={() => dismissPrompt(false)} className="flex-1 rounded-xl border border-line px-4 py-3.5 font-semibold">
                Not yet
              </button>
            </div>
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}

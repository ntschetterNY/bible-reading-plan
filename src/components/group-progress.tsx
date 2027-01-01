"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

export type Member = { is_me: boolean; display_name: string | null; day_keys: string[] };

export type MyGroup = { id: string; name: string; invite_code: string; owner_id: string };

export const GROUP_REFRESH_MS = 30_000;

/** Loads group_progress, again on focus and every 30 seconds. A late response never replaces a newer one. */
export function useGroupProgress(year: number, reloadKey: string) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [failed, setFailed] = useState(false);
  const generation = useRef(0);

  const load = useCallback(() => {
    const ticket = ++generation.current;
    supabase()
      .rpc("group_progress", { p_year: year })
      .then(({ data, error }) => {
        if (ticket !== generation.current) return;
        if (error) {
          setFailed(true);
          return;
        }
        setFailed(false);
        setMembers(data as Member[]);
      });
  }, [year]);

  useEffect(() => {
    load();
    const id = setInterval(load, GROUP_REFRESH_MS);
    const onFocus = () => {
      if (document.visibilityState === "visible") load();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      generation.current += 1;
    };
  }, [load, reloadKey]);

  return { members, failed };
}

/** The caller's group, or null when they have not joined one. */
export function useMyGroup() {
  const [group, setGroup] = useState<MyGroup | null | undefined>(undefined);

  const load = useCallback(() => {
    supabase()
      .from("groups")
      .select("id, name, invite_code, owner_id")
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setGroup(null);
        else setGroup(data);
      });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { group, reload: load, setGroup };
}

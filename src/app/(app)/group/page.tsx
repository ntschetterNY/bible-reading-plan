"use client";

import Link from "next/link";
import { useApp } from "@/components/app-provider";
import { useGroupProgress } from "@/components/group-progress";
import { GroupSummary, MonthGrid, WhereEveryoneIs, groupRows } from "@/components/together";
import { Card } from "@/components/ui";

export default function GroupPage() {
  const { year, todayKey, profile, done } = useApp();
  const { members, failed } = useGroupProgress(year, `${profile.share_progress}:${profile.display_name ?? ""}`);
  const rows = members
    ? groupRows(
        members.map((member) => (member.is_me ? { ...member, day_keys: [...done] } : member)),
        todayKey,
      )
    : null;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-serif text-3xl">Reading together</h1>
        <p className="mt-1 text-sm text-muted">
          Your group
          {rows ? ` · ${rows.length} ${rows.length === 1 ? "reader" : "readers"}` : ""}
          {" · "}refreshes every 30 seconds
        </p>
      </header>

      {!profile.share_progress && (
        <Card className="p-4 text-sm">
          Sharing is off, so other people in your group cannot see you.{" "}
          <Link href="/settings" className="font-medium text-accent">
            Turn it on in Settings
          </Link>
        </Card>
      )}

      {failed && !rows ? (
        <p className="text-muted">We couldn&rsquo;t load the group. Check your connection and reload.</p>
      ) : !rows ? (
        <p className="text-muted">Loading…</p>
      ) : (
        <>
          <GroupSummary rows={rows} todayKey={todayKey} />
          <WhereEveryoneIs rows={rows} todayKey={todayKey} />
          <MonthGrid rows={rows} todayKey={todayKey} />
        </>
      )}
    </div>
  );
}

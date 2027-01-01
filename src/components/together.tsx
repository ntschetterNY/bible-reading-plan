"use client";

import Link from "next/link";
import { Card } from "@/components/ui";
import { daysSoFar, groupPace, initial, paceLabel } from "@/lib/group";
import { computeStats, MONTH_NAMES, PLAN, planPosition } from "@/lib/plan";
import type { Member } from "./group-progress";

export type GroupRow = Member & {
  stats: ReturnType<typeof computeStats>;
  label: string;
};

export function groupRows(members: Member[], todayKey: string): GroupRow[] {
  return members
    .map((member) => {
      const done = new Set(member.day_keys);
      const stats = computeStats(done, todayKey);
      return { ...member, stats, label: paceLabel(stats.completed, todayKey) };
    })
    .sort((a, b) => b.stats.completed - a.stats.completed || (a.display_name ?? "").localeCompare(b.display_name ?? ""));
}

export function GroupSummary({ rows, todayKey }: { rows: GroupRow[]; todayKey: string }) {
  const elapsed = daysSoFar(todayKey);
  const readToday = rows.filter((row) => row.stats.todayDone);
  const pace = groupPace(
    rows.reduce((sum, row) => sum + row.stats.completed, 0),
    rows.length,
    elapsed,
  );
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  return (
    <Card className="flex items-center gap-4 p-4">
      <svg viewBox="0 0 76 76" width="76" height="76" role="img" aria-label={`Group pace ${pace} percent`}>
        <circle cx="38" cy="38" r={radius} fill="none" stroke="var(--line)" strokeWidth="8" />
        <circle
          cx="38"
          cy="38"
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${((circumference * pace) / 100).toFixed(1)} ${circumference.toFixed(1)}`}
          transform="rotate(-90 38 38)"
        />
        <text x="38" y="43" textAnchor="middle" fill="currentColor" fontSize="14" fontWeight="600">{pace}%</text>
      </svg>
      <div>
        <p className="font-serif text-xl">{readToday.length} of {rows.length} read today</p>
        <p className="text-xs text-muted">Group pace: {pace}% of readings so far are done</p>
        <Initials rows={rows} className="mt-2" />
      </div>
    </Card>
  );
}

export function Initials({ rows, className = "" }: { rows: GroupRow[]; className?: string }) {
  return (
    <span className={`flex flex-wrap gap-1.5 ${className}`}>
      {rows.map((row, index) => {
        const name = row.display_name ?? "You";
        const on = row.stats.todayDone;
        return (
          <span
            key={`${index}-${name}`}
            title={`${name}${on ? " has read today" : " has not read yet"}`}
            className={`grid h-7 w-7 place-items-center rounded-full text-xs font-semibold ${
              on ? "bg-accent text-on-accent" : "border border-line text-muted"
            }`}
          >
            {initial(name)}
          </span>
        );
      })}
    </span>
  );
}

export function WhereEveryoneIs({ rows, todayKey }: { rows: GroupRow[]; todayKey: string }) {
  const tick = (daysSoFar(todayKey) / 365) * 100;
  return (
    <Card>
      <div className="flex items-baseline justify-between px-4 pb-1 pt-4">
        <h2 className="font-serif text-xl">Where everyone is</h2>
        <span className="text-xs text-muted">line = today</span>
      </div>
      <ul className="divide-y divide-line">
        {rows.map((row, index) => {
          const name = row.display_name ?? "You";
          return (
            <li key={`${index}-${name}`} className="px-4 py-3">
              <div className="flex items-center gap-2">
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-semibold ${
                  row.stats.todayDone ? "bg-accent text-on-accent" : "border border-line text-muted"
                }`}>{initial(name)}</span>
                <p className="min-w-0 flex-1 truncate font-serif text-lg">
                  {name}
                  {row.is_me && <span className="ml-2 font-sans text-xs text-muted">you</span>}
                </p>
                <p className="shrink-0 text-sm tabular-nums text-muted">{row.stats.completed} of {row.stats.total}</p>
              </div>
              <div className="relative mt-2 h-2 rounded-full bg-line" aria-hidden>
                <div className="h-full rounded-full bg-accent" style={{ width: `${(row.stats.completed / row.stats.total) * 100}%` }} />
                <span className="absolute top-[-3px] h-[14px] w-0.5 bg-gold" style={{ left: `${tick}%` }} />
              </div>
              <p className="mt-2 text-xs text-muted">
                {row.stats.todayDone ? "Read today" : "Not yet today"} · {row.stats.streak}-day streak · {row.label}
              </p>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function MonthGrid({ rows, todayKey }: { rows: GroupRow[]; todayKey: string }) {
  const todayIndex = planPosition(todayKey).index;
  const today = PLAN[todayIndex];
  const month = today?.month ?? 2;
  const monthName = today?.monthName ?? MONTH_NAMES[month - 1];
  const days = PLAN.filter((day) => day.month === month);
  return (
    <Card className="p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-serif text-xl">{monthName}</h2>
        <span className="text-xs text-muted">each square is a day</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0.5" aria-label={`${monthName} check-ins by reader`}>
          <tbody>
            {rows.map((row, rowIndex) => {
              const name = row.display_name ?? "You";
              const done = new Set(row.day_keys);
              return (
                <tr key={`${rowIndex}-${name}`}>
                  <th scope="row" className="w-16 truncate pr-2 text-left text-xs font-medium text-muted">{name}</th>
                  {days.map((day) => {
                    const read = done.has(day.key);
                    const future = planPosition(day.key).index > todayIndex;
                    const isToday = day.key === todayKey;
                    return (
                      <td
                        key={day.key}
                        title={`${monthName.slice(0, 3)} ${day.day}${read ? ", read" : future ? "" : ", not read"}${isToday ? ", today" : ""}`}
                        className={`h-3 w-3 rounded-[2px] ${
                          read ? "bg-accent" : future ? "bg-transparent ring-1 ring-line" : "bg-line"
                        } ${isToday ? "outline outline-2 outline-offset-1 outline-gold" : ""}`}
                      />
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

export function GroupTodayStrip({ rows }: { rows: GroupRow[] }) {
  const read = rows.filter((row) => row.stats.todayDone).length;
  return (
    <Link href="/group" className="block">
      <Card className="flex items-center justify-between gap-3 p-4">
        <span>
          <span className="block text-sm text-muted">Your group today</span>
          <span className="font-semibold">{read} of {rows.length} have read</span>
        </span>
        <Initials rows={rows} />
      </Card>
    </Link>
  );
}

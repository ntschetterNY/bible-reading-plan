import {
  adminClient, button, emailLayout, esc, isCronRequest, sendEmails, signDone, signUserId, siteOrigin,
  type Email,
} from "@/lib/server";
import { localToday, PLAN_BY_KEY, readingLinks, type ReadingApp } from "@/lib/plan";
import { readersToRemind, reminderLookups } from "@/lib/reminders";

export const maxDuration = 60;

type ProfileRow = {
  id: string;
  display_name: string | null;
  timezone: string;
  reading_app: string;
  bible_version: string;
};

/** Daily (Vercel Cron): email today's reading to everyone who asked for reminders. */
export async function GET(req: Request) {
  if (!isCronRequest(req)) return new Response("Unauthorized", { status: 401 });
  const admin = adminClient();
  const origin = siteOrigin(req);

  const { data: profiles, error } = await admin
    .from("profiles")
    .select("id, display_name, timezone, reading_app, bible_version")
    .eq("reminders_enabled", true);
  if (error) throw error;
  if (!profiles.length) return Response.json({ sent: 0 });

  const addresses = new Map<string, string>();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    for (const u of data.users) if (u.email) addresses.set(u.id, u.email);
    if (data.users.length < 1000) break;
  }

  const now = new Date();
  const readToday = new Set<string>();
  for (const lookup of reminderLookups(profiles, now)) {
    const { data: rows, error: progressError } = await admin
      .from("reading_progress")
      .select("user_id")
      .eq("plan_year", lookup.year)
      .eq("day_key", lookup.dayKey)
      .in("user_id", lookup.userIds);
    if (progressError) throw progressError;
    for (const row of rows) readToday.add(`${row.user_id}:${lookup.year}:${lookup.dayKey}`);
  }

  const emails: Email[] = [];
  for (const profile of readersToRemind(profiles as ProfileRow[], readToday, now)) {
    const to = addresses.get(profile.id);
    const today = localToday(profile.timezone, now);
    const reading = PLAN_BY_KEY.get(today.key);
    if (!to || !reading) continue;
    const app: ReadingApp = profile.reading_app === "logos" ? "logos" : "gateway";
    const links = readingLinks(reading, app, profile.bible_version || "esv");
    const unsubscribe = `${origin}/api/unsubscribe?u=${profile.id}&sig=${signUserId(profile.id)}`;
    const done = `${origin}/done?u=${profile.id}&y=${today.year}&d=${today.key}&sig=${signDone(profile.id, today.year, today.key)}`;
    const date = `${reading.monthName} ${reading.day}`;
    const readLines = links.map((link) => `${link.label}: ${link.href}`).join("\n");
    emails.push({
      to,
      subject: `Today's reading: ${reading.passage}`,
      text: `${date}\n\nToday's reading is ${reading.passage}.\n\n${readLines}\nI read it: ${done}\nOpen the reading plan: ${origin}\n\nStop these reminders: ${unsubscribe}`,
      html: emailLayout(
        `<p style="margin:0 0 6px;font:13px Arial,sans-serif;color:#8a7f70">${esc(date)}${profile.display_name ? ` &middot; ${esc(profile.display_name)}` : ""}</p>
<p style="margin:0 0 24px;font-size:28px;line-height:1.25">${esc(reading.passage)}</p>
${links.map((link) => `<p style="margin:0 0 12px">${button(link.href, link.label)}</p>`).join("")}
<p style="margin:8px 0 0;font:14px Arial,sans-serif"><a href="${esc(done)}" style="color:#7a1f2b">I read it</a></p>`,
        `<a href="${esc(origin)}" style="color:#8a7f70">Open the reading plan</a> &middot; <a href="${esc(unsubscribe)}" style="color:#8a7f70">Stop daily reminders</a>`,
      ),
      headers: {
        "List-Unsubscribe": `<${unsubscribe}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
  }

  for (let i = 0; i < emails.length; i += 100) await sendEmails(emails.slice(i, i + 100));
  return Response.json({ sent: emails.length });
}

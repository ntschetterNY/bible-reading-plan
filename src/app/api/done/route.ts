import { NextResponse } from "next/server";
import { adminClient, verifyDone } from "@/lib/server";
import { PLAN_BY_KEY } from "@/lib/plan";

function fields(form: FormData) {
  const userId = String(form.get("u") ?? "");
  const year = Number(form.get("y"));
  const dayKey = String(form.get("d") ?? "");
  const sig = String(form.get("sig") ?? "");
  if (!verifyDone(userId, year, dayKey, sig) || !PLAN_BY_KEY.has(dayKey)) return null;
  return { userId, year, dayKey, sig };
}

function back(origin: string, userId: string, year: number, dayKey: string, sig: string) {
  const url = new URL("/done", origin);
  url.searchParams.set("u", userId);
  url.searchParams.set("y", String(year));
  url.searchParams.set("d", dayKey);
  url.searchParams.set("sig", sig);
  return NextResponse.redirect(url, 303);
}

/** Records or undoes a reading. The page sends this; opening the link does not. */
export async function POST(req: Request) {
  const form = await req.formData();
  const parsed = fields(form);
  if (!parsed) return new Response("That link isn't valid.", { status: 400 });
  const table = adminClient().from("reading_progress");
  const { error } = form.get("action") === "undo"
    ? await table.delete().eq("user_id", parsed.userId).eq("plan_year", parsed.year).eq("day_key", parsed.dayKey)
    : await table.upsert(
        { user_id: parsed.userId, plan_year: parsed.year, day_key: parsed.dayKey },
        { onConflict: "user_id,plan_year,day_key", ignoreDuplicates: true },
      );
  if (error) return new Response("That didn't save. Try the link again.", { status: 500 });
  return back(new URL(req.url).origin, parsed.userId, parsed.year, parsed.dayKey, parsed.sig);
}

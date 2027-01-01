import Link from "next/link";
import { adminClient, verifyDone } from "@/lib/server";
import { PLAN_BY_KEY } from "@/lib/plan";

const frame = (body: string) => (
  <main className="mx-auto grid min-h-screen max-w-md place-items-center px-5 py-12">
    <section className="w-full rounded-2xl border border-line bg-card p-6 text-center">
      {body}
    </section>
  </main>
);

export default async function DonePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const userId = String(query.u ?? "");
  const year = Number(query.y);
  const dayKey = String(query.d ?? "");
  const sig = String(query.sig ?? "");
  const reading = PLAN_BY_KEY.get(dayKey);
  if (!reading || !verifyDone(userId, year, dayKey, sig)) {
    return (
      <main className="mx-auto grid min-h-screen max-w-md place-items-center px-5 py-12 text-center">
        <div>
          <p className="font-serif text-2xl">That link isn&rsquo;t valid.</p>
          <p className="mt-3"><Link href="/" className="font-semibold text-accent">Open the reading plan</Link></p>
        </div>
      </main>
    );
  }

  const { data, error } = await adminClient()
    .from("reading_progress")
    .select("day_key")
    .eq("user_id", userId)
    .eq("plan_year", year)
    .eq("day_key", dayKey)
    .maybeSingle();
  if (error) {
    return frame("We couldn't check that reading. Try the link again.");
  }
  const read = Boolean(data);

  return (
    <main className="mx-auto grid min-h-screen max-w-md place-items-center px-5 py-12">
      <section className="w-full rounded-2xl border border-line bg-card p-6">
        <p className="text-sm font-medium uppercase tracking-widest text-accent">
          {reading.monthName} {reading.day}
        </p>
        <h1 className="mt-2 font-serif text-3xl leading-tight">{reading.passage}</h1>
        <p className="mt-3 text-muted">{read ? "Marked as read." : "Did you finish this reading?"}</p>
        {/* A mail scanner only fetches this page. The reading is recorded when this form is sent. */}
        <form method="post" action="/api/done" className="mt-6">
          <input type="hidden" name="u" value={userId} />
          <input type="hidden" name="y" value={year} />
          <input type="hidden" name="d" value={dayKey} />
          <input type="hidden" name="sig" value={sig} />
          <input type="hidden" name="action" value={read ? "undo" : "mark"} />
          <button className="w-full rounded-xl bg-accent px-4 py-3.5 font-semibold text-on-accent">
            {read ? "Undo" : "I read it"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm">
          <Link href="/" className="font-medium text-accent">Open the reading plan</Link>
        </p>
      </section>
    </main>
  );
}

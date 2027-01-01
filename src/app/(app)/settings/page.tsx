"use client";

import { useState, useSyncExternalStore } from "react";
import { useApp } from "@/components/app-provider";
import { useMyGroup } from "@/components/group-progress";
import { Card, Toggle, inputClass } from "@/components/ui";
import { BIBLE_VERSIONS } from "@/lib/plan";
import { supabase } from "@/lib/supabase";

export default function SettingsPage() {
  const { userId, email, profile, saveProfile, signOut } = useApp();
  const { group, setGroup } = useMyGroup();
  const [name, setName] = useState(profile.display_name ?? "");
  const [saved, setSaved] = useState(false);
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [inviteNote, setInviteNote] = useState<string | null>(null);
  const trimmed = name.trim();
  const changed = trimmed !== "" && trimmed !== profile.display_name;

  return (
    <div className="space-y-5">
      <h1 className="font-serif text-3xl">Settings</h1>

      <form
        className="space-y-1.5"
        onSubmit={async (e) => {
          e.preventDefault();
          if (changed) setSaved(await saveProfile({ display_name: trimmed }));
        }}
      >
        <label htmlFor="name" className="block text-sm font-medium">
          Your name
        </label>
        <div className="flex gap-2">
          <input id="name" className={inputClass} value={name} maxLength={40} required onChange={(e) => { setName(e.target.value); setSaved(false); }} />
          <button disabled={!changed} className="rounded-xl bg-accent px-5 font-semibold text-on-accent disabled:opacity-40">
            Save
          </button>
        </div>
        <p className="h-5 text-sm text-muted" aria-live="polite">{saved && !changed ? "Saved" : ""}</p>
      </form>

      <Card className="divide-y divide-line">
        <fieldset className="px-4 py-4">
          <legend className="font-medium">Open readings in</legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {([
              ["gateway", "Bible Gateway"],
              ["logos", "Logos"],
            ] as const).map(([value, label]) => (
              <label key={value} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 ${
                profile.reading_app === value ? "border-accent bg-accent-soft" : "border-line"
              }`}>
                <input
                  type="radio"
                  name="reading_app"
                  value={value}
                  checked={profile.reading_app === value}
                  onChange={() => saveProfile({ reading_app: value })}
                />
                <span className="font-medium">{label}</span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted">
            {profile.reading_app === "logos"
              ? "Opens the Logos app if you have it, otherwise Logos on the web."
              : "Opens the passage on Bible Gateway."}
          </p>
        </fieldset>
        <label className="block px-4 py-4">
          <span className="font-medium">Bible in Logos</span>
          <span className="mt-0.5 block text-sm text-muted">Used when you open readings in Logos. You need this Bible in your library.</span>
          <select
            className={`${inputClass} mt-3`}
            value={profile.bible_version}
            onChange={(e) => saveProfile({ bible_version: e.target.value })}
          >
            {BIBLE_VERSIONS.map((version) => (
              <option key={version.id} value={version.id}>{version.name}</option>
            ))}
          </select>
        </label>
        <Toggle
          checked={profile.reminders_enabled}
          onChange={(v) => saveProfile({ reminders_enabled: v })}
          title="Daily reminder email"
          detail={`Each morning, the day's reading is sent to ${email}.`}
        />
        <Toggle
          checked={profile.share_progress}
          onChange={(v) => saveProfile({ share_progress: v })}
          title="Share my progress"
          detail="People in your group see your name and how far along you are."
        />
      </Card>

      <Card className="space-y-3 p-4">
        <div>
          <h2 className="font-medium">Invite link</h2>
          <p className="mt-0.5 text-sm text-muted">Anyone with this link can join your group after they sign in. Sign-up stays open.</p>
        </div>
        {group === undefined ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : !group ? (
          <p className="text-sm text-muted">You are not in a group yet. Open an invite link to join one.</p>
        ) : (
          <>
            <p className="break-all rounded-xl border border-line px-3 py-2 font-mono text-sm">{origin ? `${origin}/join/${group.invite_code}` : "…"}</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(`${origin}/join/${group.invite_code}`);
                    setCopied(true);
                    setInviteNote(null);
                  } catch {
                    setInviteNote("Select the link and copy it.");
                  }
                }}
              >
                {copied ? "Copied" : "Copy"}
              </button>
              {group.owner_id === userId && (
                <button
                  type="button"
                  disabled={rotating}
                  className="rounded-xl border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40"
                  onClick={async () => {
                    setRotating(true);
                    setInviteNote(null);
                    const { data, error } = await supabase().rpc("rotate_invite_code", { p_group: group.id });
                    setRotating(false);
                    if (error || typeof data !== "string") {
                      setInviteNote("A new link could not be made. Try again.");
                      return;
                    }
                    setGroup({ ...group, invite_code: data });
                    setCopied(false);
                    setInviteNote("The old link no longer works.");
                  }}
                >
                  {rotating ? "Making a new link…" : "New link"}
                </button>
              )}
            </div>
            {inviteNote && <p className="text-sm text-muted" aria-live="polite">{inviteNote}</p>}
          </>
        )}
      </Card>

      <div className="flex items-center justify-between px-1 pt-2">
        <p className="truncate text-sm text-muted">Signed in as {email}</p>
        <button type="button" onClick={signOut} className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-accent">
          Sign out
        </button>
      </div>
    </div>
  );
}

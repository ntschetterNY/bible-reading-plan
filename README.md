# Bible Reading Plan

A small web app for reading through the Bible in a year together. Anyone can sign in with
an emailed code or with Google, check off each day's reading, see how far behind or ahead
they are, and follow the progress of the people in their group who choose to share.

- **Today** – the day's passage, a link to read it in Bible Gateway or Logos, streak, and a catch-up list
- **Plan** – the whole year, month by month, like the printed sheet
- **Together** – the group's pace, where each reader is, and this month's check-ins. Refreshes every 30 seconds.
- **Settings** – name, where readings open, daily reminder email, sharing, and the group invite link

## How it fits together

| Piece | Role |
| --- | --- |
| Next.js on Vercel | The app, plus three server routes under `src/app/api` |
| Supabase | Accounts and data (`profiles`, `reading_progress`, `groups`, `group_members`), protected by row level security |
| Resend | Sends the sign-in code email and the daily reminder |

The reading plan itself is in `src/lib/plan.ts`. Progress is stored per user, per year, by
calendar day (`MM-DD`), so the same plan works every year.

Sign-in: `/api/auth/send` creates a one-time code with the Supabase admin API and emails it
through Resend. The browser then exchanges the code (or the emailed link) for a session.
Continue with Google uses Supabase's Google provider. A Google account with the same
confirmed email stays on the existing account, so progress is kept. The client secret stays
in Supabase, not in this repository.

Reminders: Vercel Cron calls `/api/cron/reminders` once a day at 11:00 UTC (see
`vercel.json`). It emails the day's reading to everyone with reminders on who hasn't
already checked it off.

## Setup

1. **Supabase** – run `0001_init.sql` and `0002_reading_app.sql`, sign in once so a profile exists, then run `0003_groups.sql`. That file creates the one group from the accounts that already exist. Running it before anyone has signed in leaves no group and no invite link.
2. **Resend** – verify a sending domain and create an API key.
3. **Vercel** – set the environment variables listed in `.env.example`.
4. **Google** – create a web OAuth client. Its authorized redirect URI is the Supabase project's `/auth/v1/callback`. Enter that client's ID and secret in the Supabase Google provider. The secret stays there, not in an environment variable. In Supabase URL configuration, set the Site URL to the live site, and add Redirect URLs for `/auth/callback` on the live site, on Vercel preview deployments, and on `http://localhost:3000`. Without those, Supabase sends the person to the Site URL, and both the session and the invite return are lost.

## Local development

```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev
```

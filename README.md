# The Health Data Flow

Mobile-first web prototype of a home-to-hospital health data system (Collect → Verify → Govern → Archive → Interpret & Act, with Protect across every step). Patient, family/caregiver and clinician views in English, Thai and Japanese. **All data is simulated** in MIMIC-IV v3.1 table/column names — no real patient data.

- `index.html` — the built single-file app (served as-is by Vercel).
- `src/` — app source (`data.js`, `core.js`, `i18n.js`, `app.js`, `index.html`). Rebuild with `python3 build.py` (writes `dist/index.html`; copy it to `index.html`).
- `api/line.js` — sends a Flex Message alert card from your **LINE Official Account** (Messaging API).
- `api/line-webhook.js` — LINE webhook: replies to "link" with a link code (for the signed-in app) and the LINE user ID.
- `app.html` (served at **/app**) — **Everwell signed-in app**: real accounts and real data entry (Supabase). Source in `src/live/`.
- `api/config.js` — gives the signed-in app its Supabase URL and public anon key. `api/line-me.js` — sends a person's own Act/Emergency alert to the LINE account they linked, and nobody else.
- `supabase/schema.sql` — database tables (MIMIC-IV names: chartevents, prescriptions, emar, audit_view_logs, plus profiles and alerts) with Row Level Security.

## Real accounts (Supabase)
1. Create a free project at supabase.com (region: Southeast Asia (Singapore)).
2. Supabase → **SQL Editor** → New query → paste all of `supabase/schema.sql` → **Run**.
3. Supabase → **Authentication → URL Configuration**: Site URL = `https://<your-app>.vercel.app/app`; add the same under Redirect URLs.
4. Supabase → **Project Settings → API**: copy the Project URL and the `anon` `public` key.
5. Vercel → Settings → Environment Variables: `SUPABASE_URL` = Project URL, `SUPABASE_ANON_KEY` = anon key. Redeploy.
   (Never put the `service_role` key in Vercel or the browser; it isn't needed.)
6. Open `/app` → Create account. If you ran an older `schema.sql` before, run the new one again (it is safe to re-run): it adds roles and sharing.

**Roles.** The log-in screen asks *Patient*, *Caregiver* or *Doctor*. Patients log readings and medicines and, under **Sharing**, add a caregiver or doctor by the email they signed up with, then switch each person's access on or off. Caregivers see only the person who shared with them (read-only). Doctors see a list of every patient who shared with them and pick one. Every section a caregiver or doctor opens is written to the patient's access log. Anyone can sign up as a doctor (no licence check), so patients decide who they trust.

6b. Open `/app` → Create account. The demo's landing page also shows "Create your own account".

Per-person LINE alerts in /app need `LINE_CHANNEL_ACCESS_TOKEN` and `LINE_CHANNEL_SECRET`, and the webhook URL `https://<your-app>.vercel.app/api/line-webhook` with *Use webhook* on. Each person adds the OA, sends "link", and pastes the code in Profile → LINE alerts.

## Deploy on Vercel
1. In Vercel: **Add New → Project → Import** this repository. Framework preset: **Other**. No build command needed.
2. Add Environment Variables (Project → Settings → Environment Variables):
   | Name | Required | What |
   |---|---|---|
   | `LINE_CHANNEL_ACCESS_TOKEN` | yes | Messaging API channel → *Channel access token (long-lived)* |
   | `DEMO_PASSCODE` | recommended | Anyone sending an alert must type this, so strangers can't spam your followers |
   | `LINE_TO_USER_ID` | optional | Demo alerts go only to these people: one LINE user ID, or several separated by commas. Empty = broadcast to all followers |
   | `LINE_CHANNEL_SECRET` | for the webhook | Verifies webhook signatures and signs link codes |
   | `SUPABASE_URL`, `SUPABASE_ANON_KEY` | for /app | Real accounts and data (see below) |
   | `APP_URL` | optional | Link for the card's button (defaults to the page that sent it) |
3. Redeploy.

## Set up the LINE Official Account
1. Create an Official Account at LINE Official Account Manager, then enable **Messaging API** for it (Settings → Messaging API). This creates a channel in the LINE Developers Console.
2. In the LINE Developers Console → your channel → **Messaging API** tab: issue the long-lived channel access token → `LINE_CHANNEL_ACCESS_TOKEN`.
3. Add the account as a friend (QR code on the same tab). With no `LINE_TO_USER_ID`, alerts are **broadcast** to all followers, like a bank's notification account.
4. Set the webhook URL to `https://<your-app>.vercel.app/api/line-webhook` and turn on *Use webhook*. Anyone who sends "link" gets their link code and LINE user ID.

In the app: Family → **Send LINE message** → *Send from Official Account*. Tick **Auto-send new Act / Emergency alerts** to push every new Act/Emergency alert automatically.

Free LINE OA plans include a limited number of messages per month; broadcasts count once per follower.

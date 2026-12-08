# The Health Data Flow

Mobile-first web prototype of a home-to-hospital health data system (Collect → Verify → Govern → Archive → Interpret & Act, with Protect across every step). Patient, family/caregiver and clinician views in English, Thai and Japanese. **All data is simulated** in MIMIC-IV v3.1 table/column names — no real patient data.

- `index.html` — the built single-file app (served as-is by Vercel).
- `src/` — app source (`data.js`, `core.js`, `i18n.js`, `app.js`, `index.html`). Rebuild with `python3 build.py` (writes `dist/index.html`; copy it to `index.html`).
- `api/line.js` — sends a Flex Message alert card from your **LINE Official Account** (Messaging API).
- `api/line-webhook.js` — optional webhook: replies to new followers with their LINE user ID.

## Deploy on Vercel
1. In Vercel: **Add New → Project → Import** this repository. Framework preset: **Other**. No build command needed.
2. Add Environment Variables (Project → Settings → Environment Variables):
   | Name | Required | What |
   |---|---|---|
   | `LINE_CHANNEL_ACCESS_TOKEN` | yes | Messaging API channel → *Channel access token (long-lived)* |
   | `DEMO_PASSCODE` | recommended | Anyone sending an alert must type this, so strangers can't spam your followers |
   | `LINE_TO_USER_ID` | optional | Push to one person instead of broadcasting to all followers |
   | `LINE_CHANNEL_SECRET` | optional | Verifies webhook signatures |
   | `APP_URL` | optional | Link for the card's button (defaults to the page that sent it) |
3. Redeploy.

## Set up the LINE Official Account
1. Create an Official Account at LINE Official Account Manager, then enable **Messaging API** for it (Settings → Messaging API). This creates a channel in the LINE Developers Console.
2. In the LINE Developers Console → your channel → **Messaging API** tab: issue the long-lived channel access token → `LINE_CHANNEL_ACCESS_TOKEN`.
3. Add the account as a friend (QR code on the same tab). With no `LINE_TO_USER_ID`, alerts are **broadcast** to all followers, like a bank's notification account.
4. Optional: set the webhook URL to `https://<your-app>.vercel.app/api/line-webhook` and turn on *Use webhook*; new followers then get their user ID.

In the app: Family → **Send LINE message** → *Send from Official Account*. Tick **Auto-send new Act / Emergency alerts** to push every new Act/Emergency alert automatically.

Free LINE OA plans include a limited number of messages per month; broadcasts count once per follower.

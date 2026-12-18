# WAQAS WORKER

Separate Next.js worker portal for genuine creative and digital-marketing work.

## Live application

- Vercel project: `waqas-worker`
- Project root: `worker-app`
- Production URL: https://waqas-worker.vercel.app

## Implemented

- Supabase email/password registration, login, logout and password-reset email.
- Worker profiles and phone/WhatsApp details.
- Published task list, task reservation and delivery submission.
- Admin task publishing, pause/resume controls, and worker directory.
- Admin submission review with an atomic reward-credit operation; rejected work can be corrected and resubmitted.
- Worker earnings ledger and payout requests.
- Admin payout rejection or paid marking; paid withdrawals are recorded atomically.
- Row Level Security on every worker table. Admin authorization uses the trusted `app_metadata.worker_role` claim, never editable user metadata.
- Worker data uses separate `worker_*` tables and does not modify the existing WAQAS SMM order/wallet tables.

## Supabase setup

The worker app uses the existing Waqas-SMM Supabase project. Vercel production and preview variables are configured:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Do not add a Supabase service-role/secret key to the browser app.

In Supabase Dashboard:
1. Open Authentication → URL Configuration.
2. Set Site URL to `https://waqas-worker.vercel.app`.
3. Add `https://waqas-worker.vercel.app/**` to Redirect URLs.
4. In Authentication → Users, register the owner account by visiting the worker app first.
5. Open that user and set the trusted **App Metadata** JSON to include `"worker_role": "admin"`. Do not set this in User Metadata.
6. Sign out and sign back in so the refreshed session contains the admin claim.

After the first admin signs in, they can publish tasks and review work in the Admin panel.

## Worker task and payout rules

- Tasks are for genuine design, video editing, writing, moderation, and other legitimate deliverables.
- Workers submit a delivery URL and note; admins review before rewards are credited.
- Payout requests are balance-checked in the database, and payment is still manual. Mark a payout as paid only after the actual transfer is completed.
- The PR.SOCIAL API is not connected. Its operator balance does not automatically distribute earnings to individual workers. Any future approved integration must remain server-side and comply with provider/platform rules.
- Do not use this portal to automate fake followers, likes, views, subscriptions, or artificial traffic.

## Deployment

Vercel Git integration deploys commits from `main`. Confirm the latest deployment is READY before treating a release as live.

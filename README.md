# Bidayaat

Bidayaat is a responsive financial learning website for schools and universities. Learners practice with fictional market cases, choose a path, and read an explanation of the outcome. The site has no live prices, real money, grades, or answer scores.

## Run locally

```sh
npm install
npm run dev
```

Open [http://localhost:4173](http://localhost:4173). The opening learner challenge and educator preview work without an account. Learners verify their email to unlock case studies and save progress to their account.

## Build for Cloudflare Pages

```sh
npm run build
```

Next.js exports the static site to `out/`, which is configured as the Cloudflare Pages build output directory.

## Supabase-backed accounts

`public/supabase-config.js` points the browser at the Bidayat Supabase project and uses its publishable key. The learning platform migration creates profiles, institutions and invites, the case library, and learner progress. It backfills profiles for existing registered Auth users. Accounts use one institution at a time. A school sees its roster and completion counts, and each learner can see their own choices.

To apply pending migrations to a linked project, inspect the changes first:

```sh
supabase db push --linked --dry-run
supabase db push --linked
```

The database checks in `supabase/tests/bidayaat_learning_platform.sql` use temporary fixtures inside a transaction that rolls back. Run them with `supabase db query --linked --file supabase/tests/bidayaat_learning_platform.sql`.

Learners who start from the public demo enroll independently after entering their emailed verification code. Supabase verifies the codes and sends them through Resend SMTP in production. Production allows up to 30 auth emails per hour with a one-minute cooldown per address. The confirmation and magic-link email templates must both contain `{{ .Token }}`. Their shared local template is `supabase/templates/email-code.html`. For a hosted project, apply the template under both Confirm sign up and Magic Link in the Supabase Auth email templates. A trusted Supabase administrator assigns the `content_admin` role through Auth `app_metadata`. Keep service-role keys out of browser code and this repository.

## Content administration

Open [`/admin/`](http://localhost:4173/admin/) to sign in to the case-study CMS. The local demo account is `admin@bidayaat.local` with password `BidayaatDemo!2026`. It is enabled only on `localhost` and `127.0.0.1`; its case edits are saved separately in this browser and never reach Supabase or student accounts.

For shared content, sign in with a Supabase Auth account whose trusted `app_metadata.role` is `content_admin`. The admin panel accepts an emailed one-time code or an existing account password. There is no public admin sign-up or browser-side role assignment. Assign the role from a trusted Supabase administrator workflow. The `bidayaat_case_studies` table and its row-level security policies must be applied before shared case editing will work.

Select **Upload case study** to open the case form. Enter the overview, fictional companies and chart values, learning facts, student choices, and outcome explanations, then save as a draft. Review and publish a case to make it available to students; learner case lists read published rows only.

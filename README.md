# Bidayaat — Qatar Investment Game

Open the app with:

```sh
python3 serve.py
```

Then visit [http://localhost:4173](http://localhost:4173). The app uses the Bidayat Supabase project. Teacher changes are saved through the classroom snapshot RPC. Student reads use a classroom-scoped projection.

## Qatar market learning prototype

The app includes a Qatar Exchange practice market, student portfolios, QAR virtual cash, private stress scenarios, shared classroom arena choices, optional missions, a learning-first leaderboard, teacher-reviewed coin rewards, Shariah methodology notes, and an institution overview. The teacher can refresh an on-demand Twelve Data batch snapshot for six Qatar symbols; only quotes returned by the account are displayed as live, and trades are enabled only for those symbols. Before refresh, sample prices are not presented as live. Company identities and symbols are based on Qatar Exchange materials; market scenarios and news are fictional. See the [QSE listed-company directory](https://www.qe.com.qa/en/listed-companies).

Students start with QAR 10,000 in virtual capital on newly seeded classes. Game coins are separate from QAR and have no cash value. Shariah results are intentionally left unclassified until a methodology and source are approved. The market explanation is static learning content; an AI model and live news feed are not connected. The institution page is a single-class overview; multi-school accounts and competition administration are not implemented.

## Student market and game actions

The connected Supabase project has the student game action migrations applied, including class-scoped market quotes, validated virtual-QAR trades, saved stress replays, and trade/earnings history. Migration `20261019224000_twelve_data_market_quotes.sql` adds provider-backed quote availability, market dates, and class-scoped Twelve Data quote history. It also makes leaderboards and stress replays ignore unavailable quote prices and rejects trades unless the saved company quote came from Twelve Data. Existing sample rows remain unavailable until the teacher refreshes quotes.

Student trade and mission changes are committed through Supabase RPCs. Market trade history and normalized holdings stay in sync with the classroom game snapshot. Teacher updates continue to use the classroom snapshot RPC, which preserves student-owned game fields while merging teacher changes.

## Sign-up and sign-in

Teachers and students can create accounts with any email address and an eight-character-minimum password, sign in, and request a password reset. New teachers get a classroom on first sign-up. Students sign up or sign in and then join with the code their teacher gives them. The student membership RPC still enforces the classroom link and the existing student-scoped projection.

The app upgrades an active anonymous classroom owner by linking an email identity to the existing Supabase user before setting a password, preserving that classroom membership. Local Supabase Auth is configured for email redirects at `http://localhost:4173/auth/callback` and manual identity linking. For the hosted project, allow the local and production app URLs under Authentication → URL Configuration, including `/auth/callback`, enable email/password sign-ups and manual linking, and configure a production SMTP sender. The hosted Supabase dashboard settings are separate from `supabase/config.toml`. Email confirmation must be enabled for the verification and recovery links to work as intended.

Supabase Auth owns passwords; the app never stores them in classroom data. Clearing browser storage can still lose access to an anonymous classroom until its owner has verified and linked an email. The classroom itself is still stored as a JSON snapshot per teacher account, and teacher/student membership requires invite codes. Twelve Data access uses a server-side API key; never put it in `src.js` or any browser bundle. For local development, copy `.env.example` to `.env` and set `TWELVE_DATA_API_KEY`. The local quote route reads that file and caches batch responses for 15 minutes. The Cloudflare Pages deployment is [bidayaat.pages.dev](https://bidayaat.pages.dev); `TWELVE_DATA_API_KEY` is configured as a production secret, and the Pages Function serves quotes from Twelve Data. Successful snapshots store provider and market date in the class snapshot and normalized current-quote table; a class-scoped history table records each successful refresh for later lookup. Search filters the saved QSE company list; the history is snapshot-level, not a tick archive. The active Basic 8 account returned a QAR quote for IQCD; QNBK, ORDS, QIBK, QGTS, and CBQK returned plan entitlement errors and remain non-tradeable until the provider plan supports them. Shariah methodology, AI services, reward fulfillment, and multi-institution access remain unconnected. See [BACKEND_ROADMAP.md](BACKEND_ROADMAP.md) for the broader backend work.

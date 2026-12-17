# Bidayaat

Bidayaat teaches investing through decisions, explanations, graphs, and a QAR practice market. The opening Company A/B decision is public. An email-verified account is required for the 150 practice cases and market trading. Anyone with a classroom invite can join by entering a name; accounts are needed to create classrooms and use other account features.

## Run locally

```sh
npm install
npm run dev
```

Open http://127.0.0.1:4173. The dev launcher reuses an existing Bidayaat server instead of failing with EADDRINUSE. If another app occupies the port, it chooses the next available port and prints the address. Set `PORT=4180 npm run dev` to choose a different starting port.

For a production-style local run:

```sh
npm run build
npm start
```

The classroom and profile APIs use the Next.js Node runtime. For a local Cloudflare preview, run `npx opennextjs-cloudflare build` followed by `npx wrangler dev`.

## Deploy to Cloudflare

Run `npm run deploy:cloudflare` with Wrangler authenticated to the Bidayaat Cloudflare account. OpenNext packages the site and API routes into the `bidayaat` Worker. The `BIDAYAAT_DATA` binding stores real classroom data, isolated preview classrooms, and profiles in SQLite-backed Durable Objects. Local `.data/` files stay on the local server.

The existing Pages project serves `https://bidayaat.qa` and forwards requests to that Worker through a service binding. Deploy the Pages function when its code or binding changes.

```sh
npx wrangler pages deploy --cwd cloudflare/pages --project-name bidayaat --branch main
```

## Learning flow

Try the opening decision, choose a starting point with the 1–10 slider, then create an account with your name and email and verify the emailed code. Existing users can sign in with an email code or password. Practice and market deep links require sign-in; the chosen level and intended destination are retained. Signed-in users can switch levels anytime using a single slider. Completed levels show a completion banner and a direct next-level action. Independent progress and market portfolios save in this browser per account.

Prices, balances, orders, and historical stock-chart displays use QAR. The previous USD practice wallet is converted into a separate QAR save without overwriting its original. The conversion uses the QCB reference parity, 3.64 QAR per USD; conversion fees are not modelled. Original research files retain their source currency.

The market has twenty parody companies, a name/symbol search, and updates prices and news each second while visible. Existing ten-stock portfolios are extended without resetting cash, holdings, or history. The original ten prices use the dated reference; the ten additional companies use fictional QAR starting prices. The latest headline updates live; readers can refresh the recent-news list without the list moving underneath them. Company names, price movements, and news belong to the practice simulation.

## Classrooms

Open **Classrooms** while signed in to:

- Create one or more classrooms and share their invite codes.
- Join another teacher’s classroom using its code.
- Assign cases from any of the ten practice levels.
- Create a case with skills, facts, a question, answer explanations, and a correct option.
- Save cases as drafts and assign them when ready.
- Import a case from JSON using the downloadable example.
- Attach a PDF or text reading file, up to 2 MB.
- Review each student’s opened, attempted, and completed assignments.

A teacher can both teach their own classes and join someone else’s class as a student. Classroom membership is independent of the older institution-role system. A teacher can unassign a case; edits after students start require a new version to preserve their records.

Classroom links open a name-only join form, including market-classroom invitations. Guests can open classroom activities without an account; a verified account is required to trade in a market competition or use other account features. Guests can join multiple classrooms in the same browser. Sign-in still supports joining with a code when needed.

## Educator preview

From Sign in, choose **View educator preview**, or open `/?view=educator`.

This is a working preview, with separate teacher and student identities inside a private preview session. Create a classroom, assign a case, switch to student preview, and enter the preview classroom code. Opening and completing cases requires sign-in, including in preview. Switching back shows participation. Preview classes are separate from signed-in account classes, and preview codes do not enroll real accounts.

## Authentication and classroom persistence

Existing Supabase email-code and password authentication is configured in `public/supabase-config.js`. The browser includes its existing access token in classroom requests. The local API verifies registered users with Supabase before accessing real classroom records. No service-role key is used.

With the local Next.js server, classrooms, custom cases, attachments, membership, and classroom participation persist in `.data/classrooms.json`, which is excluded from Git. The Cloudflare Worker persists them in Durable Objects. Writes are serialized and atomic. Classroom reads and writes enforce ownership and membership, and students receive only their own participation. Guest classroom identities use a random HTTP-only cookie and can only access rooms they joined. Preview sessions use a separate data namespace.

## Legacy content administration

`/admin/` retains the earlier global case-management interface. It is separate from teacher-created classroom cases. The local demo account remains enabled only on localhost and 127.0.0.1; its edits stay separate from real student accounts. Shared legacy CMS access still requires a trusted Supabase content-admin account. Included curriculum cases are read-only in that older editor.

## Verification

```sh
npm test
npm run build
```

Tests cover all 150 cases, numbered levels, historical charts, QAR conversion, bid/ask trades, news updates, classroom authorization, draft visibility, file privacy, case imports, concurrent enrollment, and participation persistence.

## Look ahead learning aid

Open Company news → Look ahead to see scheduled practice events in separate windows: the next hour, 1–3 hours ahead, or 3–5 hours ahead. One market minute takes one real second while the simulation is active. Each card shows the affected stock, countdown, scheduled rise/drop effect, explanation, current QAR price, and held shares. Review buying/selling opens an order for the learner to review; it never trades automatically. Events are saved with the portfolio, applied at their scheduled tick, and published into news afterward. Random price movement continues before and after the event; this is a scripted teaching aid rather than a real-market prediction.

## Evolving market stories

The market generates company-specific announcements, project follow-ups, completions, changing market regimes, and sector leadership. Its narrative memory avoids recently used headlines and recently featured companies. New planned events use varied intervals, direction sequences, and impact sizes. Revealed events remain fixed; migration keeps older promised events and the existing portfolio intact. The generator state is persisted, so reloading continues the story instead of rerolling it. The story grammar has a large combination space and bounded repeat avoidance; it does not claim that identical concepts can never recur.

## Trading conditions and reset

Trading conditions default to Automatic and evolve over time. The selector can hold Balanced market, Rising market, Falling market, or High volatility until changed. These control the wider trend; individual company news and scheduled events can still move against it. The selection persists per account’s browser portfolio.

Reset market starts a new simulation with exactly 10,000 QAR, no holdings or trades, zero P/L, fresh prices/news/future events, Day 1, and Automatic conditions. The confirmation explains the scope. The previous market is retained for Undo reset, including after reload; the next reset replaces that backup. Lessons and classrooms are unaffected. Older USD-converted wallets are retained until their owner chooses to reset.

## Legal pages and shared footer

Every page includes Terms and conditions and Privacy policy links, opening separate tabs so an in-progress sign-in form is preserved. Public static pages are `/terms/` and `/privacy/`; neither requires an account. The policies describe virtual balances with no cash value or debt, educational limitations, classroom visibility, provider/browser/server storage, reset backups, privacy rights, and children’s consent requirements. They preserve mandatory legal rights instead of promising immunity from lawsuits.

These are dated local-preview drafts. Before public launch, supply the operator’s actual legal name/address/contact, a working privacy request channel, required student/guardian arrangements, and qualified Qatar legal review. No contact address, consent mechanism, deletion automation, or compliance certification has been invented. The drafts describe current implementation limits rather than claiming those missing processes already exist.


## Expanded syllabus and profiles

Each level now has 15 cases in three modules (150 total). The level slider shows the key skills for the selected level. Module summaries keep the longer course readable; the module containing the next unfinished case opens automatically. Five applied decision labs were added to each level without changing the original 100 case identifiers or their completion records. Full syllabus: [docs/SYLLABUS.md](docs/SYLLABUS.md).

Click your name/avatar in the header to open **Your profile**. Edit your full name, optional organisation, location and bio; upload, replace or remove a photo; then Save changes. Cancel discards the draft. The verified sign-in email is read-only. Sign out stays beside the profile button.

`/api/profile` verifies the current Supabase session before each read/write and derives the account ID from the verified provider response. Profile details and photos persist locally in `.data/profiles/` or in a per-account Durable Object on Cloudflare, with atomic writes and private no-store responses. Names are used in classrooms. Photos, bios, organisations and locations stay in profiles. Photos are cropped and resized to 256×256 JPEG in the browser, with format and size validation on the server.


## Appearance and profile phone

A moon/sun switch beside the account controls toggles light/dark appearance; the footer has no theme switch. Light is the default; the choice persists in this browser and synchronises between tabs. Both modes retain the fixed grid, and dark mode uses the supplied logo. All routes, including Terms/Privacy, share the same tokens. The compact optional phone field pairs a scrollable country-code selector with a national number. The server validates the combined international number and stores the country selection privately. Classroom Refresh immediately clears existing notices and completes silently; other success notices clear after 3.5 seconds. Routine polling does not extend their lifetime. The header stays fixed while the footer scrolls normally at the end of the document.


### Market move explanations

Click a candle or line-chart point, or choose **Why did it move?**, to inspect its price change and simulation driver. A compact panel opens below the full-width chart without changing its size. Recent-move shortcuts and a minute picker make every visible candle accessible. New moves show signed model pressures and explain whether buying or selling won. Inspection freezes the displayed chart while quotes and orders stay active; Resume chart returns to live plotting. Arrow keys explore nearby points. New candles retain scheduled event explanations and the dominant recorded trading driver even after news rotates out. Older saved points without attribution are labelled rather than assigned an invented cause.


### About, opaque controls and detailed market stories

About us is available at `/about/` through the shared footer and uses the same page shell as Terms and Privacy. It focuses on Bidayaat, with Neil’s Kouponly involvement in his founder bio. Secondary buttons have opaque theme surfaces and neutral focus indicators. The market guide covers all major controls. Candle stories use persistent, deterministic simulated order-flow scenarios, while project news explains distinct business mechanisms and follow-ups. Detailed market snapshots and reset backups migrate into IndexedDB after successful writes; repeated story text is compacted without changing balances, holdings or candle values. Clear the site’s browser data (including IndexedDB) to remove browser-held market snapshots.


### Learning credits

Each completed run of a case, including replays, adds 500 virtual QAR to the practice market. Existing independent completions are reconciled when the market opens, and replays use a new completion identity. A completed case offers Redo for 500 QAR; duplicate submissions of the same run cannot generate duplicate credits. Eligibility history and the wallet write atomically in IndexedDB. Learning credits increase the funding baseline so they do not count as trading profit. Reset starts a fresh 10,000-QAR round while retaining reward history; restoring a prior market carries over any newer case credits. The browser-backed portfolio and reward history remain account-specific within this browser.


### Mobile and desktop layouts

Phones up to 760px use dedicated single-column layouts and labelled bottom navigation, while the account header stays at the top. Market holdings become cards and chart controls, forms and learning actions use touch-sized targets. Tablet widths keep account actions and navigation in separate header rows. The desktop layout remains above 1100px. All presentations share the same routes and account data, so there is no separate mobile site or duplicated learning/trading logic. The footer remains in document flow, and both themes share these layouts.

Browser checks cover 320px/390px phone layouts, a 1024px tablet layout and a 1440px desktop layout. See `docs/LATEST_REVIEW_CHECKLIST.md` for the checked flows and limits.

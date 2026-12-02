# Bidayaat request checklist

Latest instructions override earlier requests. Checked items below describe implementation; browser verification and limitations are recorded separately in FINAL_PRODUCT_REVIEW.md.

## Agreed flow and overrides

- [x] Keep the public Company A / Company B opening decision.
- [x] Both opening choices lose 100 QAR, with six rotating explanations per company.
- [x] Remove the repeat-company loop and extra name/challenge step. Continue to starting point.
- [x] Use one 1–10 slider with clear descriptions; remove duplicate clickable numbered controls (latest revision).
- [x] After level selection, require name/email signup and email OTP. Existing users can sign in.
- [x] Account required for practice cases, market trading, and real classrooms, including direct URLs and old preview parameters. This supersedes the earlier guest-practice request.
- [x] Preserve intended destination and chosen level through sign-in/signup.
- [x] Classroom invite code optional at signup, login, and inside Classrooms.
- [x] Keep educator preview separate from account classrooms; preview does not unlock student practice.

## Visual system and opening page

- [x] Poppins throughout; white surfaces, neutral borders/shadows, rounded corners.
- [x] No hero photo, fictional-market-case heading, supporting marketing paragraph, or duplicate hero Explore button.
- [x] Keep Explore the demo in the top-right navigation; return it to the opening decision.
- [x] Two clickable news cards with large Company A / Company B names; values separate from buttons.
- [x] Red Company A rises on merger news; blue Company B falls on failed-launch news.
- [x] Different starting values and distinct dramatic paths, axes, time labels, and playback.
- [x] Neutral hover elevation and focus affordance, without red/blue glow.
- [x] Uniform loss, starting-point, signup, learning, market, and classroom surfaces.
- [x] Selected learning title outside signup card; name/email and optional invite only.

## Learning

- [x] Ten distinct levels with ten cases each (100 total), overriding earlier three tracks of ten.
- [x] Level changes load the matching ten cases.
- [x] Clear situation, useful facts, skill tags, labelled graph, and question on each case.
- [x] Historical stock/candlestick charts on selected cases; source links distinguish history from teaching scenarios.
- [x] Correct and incorrect decisions have specific explanations, with retry and completion handling.
- [x] Compact learning path, readable reviews, progress, and next-case navigation.

## Bidayaat Market

- [x] Replace Market surprises with Bidayaat Market.
- [x] Twenty recognizable parody companies, without “inspired” labels.
- [x] Prices, wallet, orders, chart values, and historical conversion in QAR.
- [x] Active second-by-second prices/news, independent paths, sectors, volatility, and events.
- [x] Candles/line, timescales, volume, bid/ask, order estimates, holdings, P/L, and trade history.
- [x] Buy/sell validation, cost basis, spreads, persistence, and multiple-tab coordination.
- [x] Readable news panel with live headline and deliberate refresh of the reading list.
- [x] Remove verbose simulation sentence and green panel shading.

## Classrooms

- [x] Teacher-owned classrooms with persistent invite codes and student membership.
- [x] Separate overview, selected classroom, assignment list, participation, and focused editor.
- [x] Create/join forms appear only when requested; library assignment is an explicit action.
- [x] Assign built-in cases by level; create/import custom cases with facts, skills, choices, explanations, level, chart, and PDF/text reading.
- [x] Draft/assign/unassign, preview, new versions, and student-safe publication.
- [x] Students see joined classrooms and assigned cases; teachers see opened, attempted, and completed work.
- [x] Server ownership, membership, attachment privacy, and preview isolation checks.

## Local server

- [x] Dev launcher recognizes an existing Bidayaat server and prints its address, avoiding a duplicate-server EADDRINUSE error. Other occupied ports use an available fallback.

## Verification

- [x] Automated curriculum, chart, trade, classroom, routing, and access-policy checks.
- [x] Complete available signed-out/preview browser checks, responsive checks, and production build; see the review for authenticated checks still blocked.
- [x] Record blocked live-auth checks and deployment limitations in FINAL_PRODUCT_REVIEW.md.
- [x] User confirmed OTP verification and lesson completion. Signed-in browser buy/sell run verified on a newly added stock.

## Latest polish revision

- [x] Remove upward arrows from Company A/B cards.
- [x] Redesign the level-selection page around one slider, without numbered shortcut buttons or nested cards.
- [x] Show completed-level badges, a completion banner, and next-level progression.
- [x] Expand to twenty stocks while preserving existing portfolios; add company search.
- [x] Reserve scrollbar space and center navigation consistently across Practice, Market, and Classrooms.
- [x] Align login and OTP primary/secondary buttons and improve touch targets.
- [x] Verify live company news and signed-in simulated buys/sells.

## Look ahead concept

- [x] Add Look ahead inside Company news, alongside Latest news.
- [x] Offer 1-, 3-, and 5-hour windows with upcoming company events and live countdowns.
- [x] Show rise/drop effect, explanation, current price, and owned shares.
- [x] Open the appropriate buy/sell form for review without automatic orders.
- [x] Persist events and apply the announced effect to prices when due; publish the event into news.
- [x] Label the feature as a scripted learning aid and explain accelerated time.
- [x] Automated scheduling, persistence, event execution, and cash-exposure tests; browser windows and holding-aware selling verified.

## Evolving market and homepage refresh

- [x] Procedural company stories with partner/region/metric variations and follow-up phases.
- [x] Bounded memory avoids recent headline and company repeats.
- [x] Vary market-regime duration, sector leadership, future-event spacing, direction runs, and shock sizes.
- [x] Persist generator state, preserve wallets and every already revealed scheduled event.
- [x] White homepage with a subtle grid/dot texture, stronger typography, raised neutral company cards, and deeper main-panel shadows.
- [x] Keep the homepage information, account flow, graph, and no-arrow card design intact.
- [x] Browser checked news variety, homepage appearance, mobile width, and console; 50 automated tests pass.

## News scrolling and split homepage heading

- [x] Remove the sticky Company news heading so it scrolls with the dialog.
- [x] Change cumulative look-ahead filters into disjoint next-hour, 1–3-hour, and 3–5-hour windows, with a visible window heading.
- [x] Put the large investment question on the left and the 100 QAR budget on the right, including mobile.
- [x] Browser verified different event lists, actual heading scroll position, desktop/mobile heading, and no horizontal overflow.
- [x] 51 automated tests pass, including time-window boundaries and non-overlap.

## Wallet display, selectable conditions, and reset

- [x] Represent the opening 100 QAR as a white wallet-style balance card, keeping the large question on the left.
- [x] Automatic trading conditions by default, with persistent manual Balanced/Rising/Falling/High-volatility choices.
- [x] Explain that company-specific events may move against the selected wider trend.
- [x] Reset market to exactly 10,000 QAR, clearing holdings, trades, P/L, prices, news, future schedule, market clock, and manual condition.
- [x] Keep lessons/classrooms separate; provide cancellation and a recoverable Undo reset.
- [x] Browser verified condition persistence after reload, reset, undo after reload, mobile fit, and clean console.
- [x] 53 automated tests pass, including manual-condition persistence and full fresh-state reset.

## Reset polish and legal pages

- [x] Align reset-dialog buttons and simplify Cancel/Start fresh wording.
- [x] Keep the restore option (latest instruction), placed within Available cash instead of a top banner.
- [x] Simplify news explanations and add a clear Why it matters label.
- [x] Add Terms and Privacy links at the bottom of every page, including legal/admin/not-found pages.
- [x] Public policy drafts clearly explain virtual balances, no redemption, and no debts from practice trades.
- [x] Describe actual account, browser, classroom, provider, reset-backup, and privacy handling.
- [x] Preserve mandatory rights; explain that legal wording cannot guarantee immunity from claims.
- [x] Mark missing legal-operator/contact and student-consent arrangements honestly before public launch.
- [x] Browser checked equal button dimensions, side restore, both legal pages, footer links, and mobile policy readability.
- [x] 55 tests and production build pass.

## Market snapshot, quantity size, and tagline

- [x] Replace the uneven market strip with four aligned cards for index, up/down/flat, conditions, and simulation time.
- [x] Separate the simulation clock from its day caption; maintain live count updates.
- [x] Reduce share entry to 124×44px desktop and 112×44px mobile.
- [x] Explicit Qatar governing-law/court wording and Qatar Law No. (13) of 2016 privacy reference, preserving mandatory rights.
- [x] Footer/browser title: Bidayaat - THE MARKET, YOUR CLASSROOM.
- [x] Browser verified equal card heights, count updates, quantity entry, mobile fit, footer text, and Qatar clause.
- [x] 56 automated tests pass.

## Shared texture and GitHub handoff

- [x] Reuse the homepage grid/dot texture across learning, level selection, auth, market, classrooms, legal, and other workspace pages.
- [x] Keep content cards white and legal text on an opaque readable surface.
- [x] Anchor the shared grid to the viewport so it stays still while scrolling, outside animated page containers.
- [x] Review homepage, loss, slider, signup, login, learning path/case, market/news/look-ahead/reset, classrooms/editor/library, educator preview, admin, legal and not-found screens.
- [x] Recheck responsive layouts, overflow, console, all 100 case outcomes and classroom/trading tests; 57 tests and production build pass.
- [x] Push the full implementation to the new private NeilPillard/bidayaat repository; local main tracks origin/main.
- [x] Invite aazamthakur@gmail.com to NeilPillard/bidayaat. GitHub resolved the email to @aazam-gh (Aazam Thakur); collaborator invitation sent, awaiting acceptance. The personal-repository UI offers collaborator access without an admin-role selector.


## Expanded syllabus and account profiles — 2 December 2026

- [x] Add five distinct applied cases per level: 50 additions, 150 total.
- [x] Provide objectives, preparation, time estimates and three modules per level; include a full developer-readable syllabus.
- [x] Include useful facts, labelled graphs, explicit assumptions, skills and specific right/wrong explanations in every new case.
- [x] Preserve original case IDs and existing completion records; calculate progress using the expanded case count.
- [x] Offer all 15 cases per level in the teacher assignment library.
- [x] Make the existing name/avatar open an account-gated profile; keep Sign out beside it.
- [x] Edit full name, optional organisation/location/bio, and upload/replace/remove a photo; keep verified email read-only.
- [x] Persist private account-specific details on the server; validate authentication, input lengths and image payloads; exclude records from Git.
- [x] Verify profile save/reload, photo save/reload/removal, Cancel, mobile layouts, updated classroom library and clean console.
- [x] 64 automated tests and production build pass.


## Profile phone, slider skills, notices and themes

- [x] Optional international phone with country code; normalised and validated on the server, never exposed to classrooms.
- [x] Classroom success/refresh messages disappear after 3.5 seconds and timers stop on navigation.
- [x] Remove What you’ll learn from the learning path; show changing level-specific skills inside the slider card.
- [x] Slightly darker fixed grid and off-white page separation in light mode.
- [x] Light/dark switch beside the account and in the shared footer; saved preference and supplied dark logo.
- [x] Shared surfaces, forms, charts, dialogs, legal pages and mobile styling use both themes.


## Latest profile and layout refinements

- [x] Confirm GitHub matched the local committed revision before editing.
- [x] Add a compact country-code dropdown beside the national phone number, with server validation.
- [x] Remove footer theme control; use light as the updated default and retain explicit theme choices.
- [x] Classroom Refresh immediately clears notices and does not create a success popup.
- [x] Remove tick marks from level key skills.
- [x] Keep the header fixed. Latest instruction overrides anchoring the footer: it scrolls normally.
- [x] Add 12px gaps between adjacent case cards in every learning-path module.
- [x] Verify mobile phone layout has no horizontal overflow and case gaps render correctly.

## Click to explain market moves

- [x] Verify GitHub matches local HEAD before work.
- [x] Click any candle or line point to show its QAR move and recorded simulation driver in a compact side panel (below on smaller screens).
- [x] Store scheduled event explanations on the exact candle; preserve them independently of the rolling news feed.
- [x] Record news pressure, competitor reactions and wider trading drivers for new candles; explicitly identify older points without recorded causes.
- [x] Pause only the chart during inspection; quotes and orders remain active. Support arrow keys, close, and resume.
- [x] Verify chart clicking, keyboard navigation, panel closing, scheduled-shock regression, and production build.

## Screen copy and chart clarity refinements

- [x] Remove Before public launch callout from both legal pages.
- [x] Remove company/practice-round label from both introductory result outcomes.
- [x] Move the headline learning tip into a separate quieter note below the result card.
- [x] Remove starting-point reassurance, learning-path access sentence, and browser progress note.
- [x] Give Change starting point a solid primary background.
- [x] Replace market list heading with Find a company; avoid repeating the visible search label.
- [x] Keep graph width unchanged when explanations open underneath.
- [x] Browse every visible move, jump to recent sharp moves, and show signed simulation pressures with direction-specific explanations.
- [x] Preserve saved attribution across JSON persistence, including zero-valued drivers.
- [x] Verify result screen, starting-point heading, path button, graph width and every-move picker in the browser.

## Latest four-exchange audit

See `LATEST_REVIEW_CHECKLIST.md` for every request and override, including removal of the entire relocated headline note, opaque controls, comprehensive market guide, richer persistent stories, the Bidayaat About page and the storage-quota fix.

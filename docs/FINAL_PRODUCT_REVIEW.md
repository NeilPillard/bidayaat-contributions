# Current product review

## Final page review — 2 December 2026

The grid now uses one fixed body-level layer across the website. The previous page-level backgrounds scrolled with the content. Keeping the layer outside the page transition containers avoids transforms changing its fixed-position reference. White panels and opaque legal documents retain contrast. Browser inspection confirmed the grid remains fixed with identical background coordinates after scrolling from 0 to 638.5px.

Reviewed the public home, opening loss, level slider, signup and login; signed-in learning path and case graph/details; market snapshot, news and distinct future windows, reset confirmation; classroom overview, teacher workspace, case editor and library assignment; educator preview; local admin login/library; both legal pages and missing-page recovery. Phone-width checks covered onboarding, account forms, preview classroom creation, legal/admin/not-found screens and the signed-in market. Checked pages had no horizontal overflow; the signed-in audit console had no errors. Existing account progress, classroom assignments and holdings were preserved.

One wording bug surfaced in generated market news: cost/credit-loss subjects could have a vague “outlook weakens” label. These now explicitly say costs/losses rise for adverse news and fall for favourable news. A generation test checks the direction across 3,000 stories. Final validation: 57 automated tests pass, including all 100 case answer outcomes; production build passes.

The product is a working local preview. Before a public launch, classroom storage needs a durable shared deployment and the legal drafts need the real operator/contact and student-consent arrangements described below. Independent progress and portfolios remain local to each account's browser.

## Main critique and applied changes

The strongest part of the site is the decision-first lesson format. The weakest parts were inconsistent access rules and crowded classroom screens. The previous guest-practice implementation contradicted the latest account requirement, level selection had lost its slider, and teachers saw classroom setup, navigation, assignment controls, and editing in one long page.

Those issues are corrected. The opening challenge remains public. It leads to the ten-level slider and then name/email signup with OTP. Practice, trading, and real classrooms require a registered session, including direct routes and old preview links. The selected level and requested destination survive authentication. Public educator preview is isolated; opening a case requires sign-in, and its API also rejects anonymous start/attempt commands.

Classrooms now have an overview with explicit create/join actions, individual classroom cards, a focused classroom workspace, assignment and participation views, and a separate editing state. Library assignment controls appear only when requested. Drafts remain private until assigned. White surfaces, neutral borders and shadows, rounded controls, and Poppins remain consistent. The level screen now uses one keyboard-accessible slider, without competing numbered buttons or nested cards. It shows progress for the selected level. Completed levels have a badge, a clear completion banner, and a direct next-level action.

The opening page retains the two news cards, distinct red/blue paths, separate values, and labelled stock-style axes. Upward arrows were removed as requested. Its restrained neutral hover elevation replaces coloured glow. Signup keeps the chosen learning title above the form. All prices and simulated trading use QAR.

## Validation record

- Browser: both opening company decisions → loss explanation → slider → selected Level 2 → signup. Chart pause, end-of-timeline, and rewind controls work.
- Browser: fresh final tab reported no console errors after the opening and keyboard-slider flow.
- Browser: market navigation and a case deep link carrying `preview=student` both route to sign-in when signed out.
- Browser: classroom overview → selected class → library level selector → assign Level 3 case.
- Browser: create a custom case → save draft → switch to student view → confirm draft absent → publish from teacher view.
- Browser: teacher participation displays existing completion/attempt records.
- Browser: classroom, opening, level, and signup layouts checked at 390px without horizontal overflow; computed font confirmed Poppins.
- Browser: keyboard slider selection matched the displayed level, selected-level progress, and primary action; only one slider remains.
- Browser: the existing account’s fully completed Level 1 shows the completion banner. Continue to Level 2 opens its ten cases. The last completed Level 1 case also shows “Level complete.”
- Browser: Practice, Market, and Classrooms have identical measured navigation X positions after reserving scrollbar space (555.953125px at the checked desktop viewport).
- Browser: twenty stocks displayed; search found the new Coca-Coola stock; bought and sold one simulated share, verified holdings and confirmation messages, and left no test shares held.
- Browser: live news headline changed; refreshing recent news and closing the dialog worked.
- Browser: mobile lesson and redesigned slider had no horizontal overflow. Login button spacing checked on a separate signed-out origin.
- Browser: name/email required validation, email/password method switching with invite preservation, classroom creation, code copy, invalid-code error, and valid-code join.
- Build: production compilation passed. Automated suite: 43 tests passed.
- Local launcher: added existing-server recognition and alternate-port selection. Its live socket check cannot be verified in this tool sandbox because local socket access returns EPERM; the existing browser-accessible server remains running on 4173.
- Automated: every one of the 100 cases renders every answer outcome, with appropriate right/wrong feedback, retry behavior, and end-of-level navigation.
- Automated: curriculum structure/skills/graphs, real dated OHLCV, QAR conversion, market dynamics/news, buy/sell spreads/cost basis/invalid orders, classroom ownership/membership/draft/file privacy, concurrent storage, and route gates.

## Practical limits

The user confirmed successful OTP verification and completion of Level 1. The signed-in browser session was then used to check completed lessons, next-level progression, and simulated buy/sell orders. A second OTP email was not sent during the visual review.

Independent lesson progress and market portfolios remain browser-local per account. Classroom records are persistent on this local Next.js server; public deployment needs durable shared storage. This is a practice simulator with parody companies, rather than a live brokerage or live market feed. The account requirement controls the normal application flow; bundled public teaching content is not a server-enforced paid-content system. No payment requirement was added.

## Market expansion

Ten additional parody stocks cover banking, energy, consumer staples, payments, retail, devices, streaming, transport, entertainment, and software. They use explicit fictional QAR starting prices; the earlier ten retain their dated researched references. The About panel explains this distinction. Saved ten-stock markets are expanded while preserving wallet balances, original quote histories, holdings, and trade history. A search field keeps the longer company list manageable.

## Small layout fixes

The scrollbar gutter is stable, so short/loading classroom pages cannot shift the global navigation. Desktop navigation has a fixed center column. Login titles are more restrained, OTP input/actions use consistent spacing and touch targets, and secondary OTP actions have equal widths. News timestamps include seconds. Opening a company from the news clears a previous watchlist search so the selected stock stays discoverable.

## Future events learning aid

Company news now includes Latest news and Look ahead. Learners can reveal the next 1, 3, or 5 market hours. Cards show a company, announced event, countdown, scripted price effect, current QAR price, and owned shares. Review buying or Review selling opens the appropriate order form without placing an order. A negative event on an owned company preselects Sell and the held quantity for review.

Events persist with the existing portfolio, execute once at the scheduled market tick, change the actual simulated price, and appear in company news. Random movement continues between events. The interface explains accelerated time and distinguishes the teaching aid from real forecasts. Scheduled effects are applied to the price at the event, rather than promising a particular price relative to the present.

Validated: 47 automated tests pass, including persistence, time windows, event execution, one-time news publication, and avoiding stock exposure after selling. Browser checks covered the future tab, changing windows, company/order navigation, buying a simulated test share, seeing the holding-aware sell shortcut, selling the test share, no console errors, and a 390px mobile dialog without horizontal overflow. No test position was left open.

## Procedural market and homepage treatment

The previous three-headline-per-company selection and alternating 30-minute future schedule caused obvious repetition. Company stories now combine sector-appropriate subjects, fictional partners, regions, and changing figures. Project arcs produce announcement, milestone, and completion updates. The persisted memory retains the most recent 120 headlines and avoids the five most recently featured companies. Market conditions last variable periods, with persistent sector trends. Newly scheduled events have varied intervals, directions, and effects; previously revealed events remain unchanged. This is procedural simulation, with bounded repeat avoidance rather than a promise of unlimited unique prose.

Validation includes 500 generated stories, 20-company coverage, follow-up generation, saved-state reproducibility, and varied scheduled events. All 50 tests pass. Browser news showed newly generated announcements and follow-ups, Look ahead remained operational, and the fresh console had no errors.

The homepage keeps all information and its two original dramatic chart paths. A quiet grid/dot background, stronger question typography, raised neutral cards, and a deeper panel shadow provide more presence while keeping the agreed white surfaces. A 390px browser check confirmed no horizontal overflow.

## Time-window and title-screen correction

Removed sticky positioning from the Company news header. Actual browser scrolling moved the header above the viewport while the dialog remained open. Look ahead previously showed cumulative lists, so near-term events appeared at the top of every tab; it now shows separate next-hour, 1–3-hour, and 3–5-hour windows. Browser checks confirmed different companies/countdowns, and automated tests cover boundary inclusion and no duplicated IDs across windows.

The homepage question is now large and left-aligned, with “You have 100 QAR” on the right. Desktop and 390px layouts were checked; no horizontal overflow was present. All 51 automated tests pass.

## Trading conditions, reset, and wallet presentation

The opening budget is now a raised white wallet-style card with a small wallet icon and layered-paper edges. The approved left-aligned question stays in place; mobile retains the right-hand balance.

The market condition selector defaults to Automatic. Manual Balanced/Rising/Falling/High-volatility modes persist and remain fixed through subsequent ticks; switching back to Automatic resumes changing regimes. The helper text distinguishes the wider trend from company-specific movement.

Reset market confirms its scope and creates a fresh 10,000 QAR market with empty holdings/trades, zero P/L, new chart history/news/scheduled events, Day 1, and Automatic conditions. It resets view controls as well. A local backup supports Undo reset even after reload. Reset and undo are serialized through the existing market lock. Lesson and classroom stores are untouched.

Browser verification observed 10,000.00 QAR cash/value, 0.00 QAR P/L, no holdings, empty trade history, Day 1 09:30, and Automatic mode immediately after reset. Undo after reload restored the exact previous cash balance. The test reset was undone, preserving the existing market. A selected manual condition survived reload. Desktop/mobile wallet and reset dialog were inspected; no horizontal overflow or console errors were found. All 53 automated tests pass.

## Reset wording, recovery placement, and legal drafts

The reset dialog now has Cancel and Start fresh actions, measured in the desktop browser at equal 203px widths, 48px heights, and identical top positions. The recovery option remains available as Restore previous market inside the Available cash card. No full-width top recovery banner remains. Reset and restore were exercised and the existing market restored afterward. News stories include a Why it matters label with plainer generated explanations.

A shared layout footer appears on every route, with public Terms and Privacy pages. Separate-tab links protect incomplete sign-in forms. Both pages were checked in the browser, including 390px privacy layout without horizontal overflow. Policy copy explicitly separates virtual balances and no practice-related payment/debt from non-waivable legal liabilities. It documents actual Supabase/browser/server/classroom handling and does not invent a privacy inbox or claim an implemented guardian/deletion workflow.

The policies are marked as local-preview drafts pending actual operator identity/contact, appropriate consent and retention arrangements, and legal review. Draft text cannot replace those operational requirements or prevent lawful claims. Primary references reviewed: Qatar Civil Code Article 259 (https://www.almeezan.qa/LawArticles.aspx?LawArticleID=36703&LawID=2559&language=en) and NCSA’s data privacy framework (https://ncsa.gov.qa/en/pages/personal-data-privacy-personal-data-privacy-protection-law). All 55 automated tests and the production build pass.

## Market overview and Qatar wording

Four consistent snapshot cards replace the single uneven strip. Up/down/flat figures update individually, the condition selector aligns with adjacent values, and the simulation time separates its clock from its day label. Desktop cards measured equal heights and top positions. Share quantity is 124×44px on desktop and 112×44px on mobile, retaining integer validation and working estimates. Mobile cards form a two-column grid with no horizontal overflow; the console remained clear.

Footer and default browser title now use “Bidayaat - THE MARKET, YOUR CLASSROOM.” Terms expressly name the laws and competent courts of the State of Qatar, subject to mandatory rights. Privacy text identifies Qatar’s Law No. (13) of 2016. The existing preview-draft/operator/contact limitations remain visible. The Qatar clause was checked in the rendered page. All 56 tests pass.


## Expanded syllabus and profile review — 2 December 2026

Added 50 original hypothetical decision labs, five per level, for 150 total. Their source links explain concepts rather than asserting historical accuracy for invented figures. Every new case includes labelled evidence, skills, a conditional decision and explanations for both options. The new OHLC exercise uses an actual illustrated candle, with yesterday’s close shown separately. The browser review caught and corrected a filled SVG axis and mismatched form input heights.

A level-specific syllabus now supplies three learning outcomes, preparation guidance, time estimates and three ordered five-case modules. Only the current module opens by default, reducing the wall of cases. Completion calculations use the actual case count. The existing account’s ten Level 1 completions remained saved and the next case became case 11. All original case identifiers remain unchanged. Teachers can assign the five new cases in every level through the existing library.

The header retains its logo and Sign out placement; the name/avatar becomes a focusable profile button. The profile form supports full name, optional organisation/location/bio, photo upload/replacement/removal, Save and Cancel. Email remains the verified account’s email. The profile endpoint verifies authentication, bounds input and streamed body size, derives identity from Supabase, rejects anonymous accounts, and validates raster payloads. Names are reflected in classroom membership on the next request; optional details/photos are never placed in classroom responses. Server records and photos stay in ignored private `.data/profiles` files, not public assets or auth tokens. Production hosting needs durable shared private storage, just like classroom records.

Browser verified name save/reload and restored the original name, photo upload/save/reload at 256px and removal, cancellation of an unsaved change, updated syllabus/module navigation and the Level 10 teacher selector’s 15 options. Phone-width profile and learning path had no horizontal overflow; form actions remained aligned. The fixed background grid remains intact. The test avatar was removed and no lesson completion or classroom assignment was created during the review. Console: no errors. Validation: 64 tests pass, including all 150 case answer outcomes, persistence/account isolation, unsafe-image rejection and syllabus continuity. Production build passes with both private API routes.


## Phone, level skills and appearance — 2 December 2026

Added an optional international phone field, normalised to +country-code digits on the server, with validation and legacy-profile compatibility. The number is private account data and is not treated as a verified contact. Removed the learning-path What you’ll learn disclosure; level-specific learning outcomes now appear in the slider and update with its value.

Classroom success notices now expire after 3.5 seconds, including Refresh and copy feedback. Polling does not prolong the timer, and leaving the workspace cancels it. Errors remain available to correct. Browser verification observed Classroom updated followed by an empty hidden status.

Introduced shared surface tokens, a slightly darker fixed grid and a saved light/dark preference. A compact moon/sun toggle sits beside account controls and in the footer for all routes. Dark mode uses the supplied PNG; forms, charts, dialogs, classroom screens, profile, legal pages and disabled controls follow the theme. The early theme application is intentional and its footer hydration boundary handles the server/client preference difference. A fresh dark-page browser check reported no console errors. Mobile profile and privacy pages fit at 390px without overflow. The test phone draft was cancelled; the user’s actual details and selected level were preserved. All 67 tests and the production build pass.

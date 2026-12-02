# Latest request audit — 2 December 2026

This reconciles the last four request exchanges. Later instructions override earlier versions.

- [x] Replace transparent secondary buttons with opaque shared surfaces, including Company news, Join with a code, Refresh, and reset controls. Light mode uses white; dark mode keeps its matching opaque surface.
- [x] Replace the blue keyboard focus outline with a neutral visible outline. Preserve keyboard accessibility.
- [x] Keep explanation cards and dialogs opaque, with the existing white/shadow style.
- [x] Expand How to use this market: search, price units, candles/line/windows, volume, pause, point explanations, all-minute browser, news refresh, Look ahead windows, time acceleration, buy/sell/spread, estimates, holdings, profit/loss, history, conditions, reset and restore.
- [x] Write and implement About us in the same page shell as Terms and Privacy, linked in the footer.
- [x] Use Bidayaat as the main brand (user clarification), referencing Neil’s involvement in Kouponly in his bio.
- [x] Include requested founders and roles; avoid invented figures, dates, performance claims, and unreleased feature promises. Copy is 371 words including headings/navigation.
- [x] Use the supplied Bidayaat deck and the Kouponly deck for context. Kouponly website supplied no usable body text through web retrieval; no extra website claims were invented.
- [x] Make candle narratives more varied with named fictional trading desks, liquidity, stop orders, profit taking, sector baskets, rebalancing and explanations of the learning point.
- [x] Improve company-event news so order delays, cost changes, expansion funding, pilots and supply disruptions explain different profit/risk mechanisms.
- [x] Keep stories tied to the simulation’s signed drivers; preserve scheduled events and recorded past price paths.
- [x] Latest override: remove the entire “A headline is a starting point” note, including its relocated version and unused styles.
- [x] Fix the discovered storage-quota failure: compact repeated story text and migrate market snapshots and reset backups to IndexedDB after successful writes, preserving cash, holdings and trades.
- [x] Complete browser verification of white surfaces, expanded guide, story persistence, and About us.
- [x] Run final tests/build (71 tests), push all changes, and verify GitHub matches local HEAD.

Browser checks also confirmed reset starts at 10,000 QAR and Restore previous market restores the pre-test cash balance with no save error. The final browser tab shows About us.

## Exact checklist re-audit

- [x] Remove remaining before-public-launch/rollout wording from legal body text, in addition to the previously removed banners.
- [x] Confirm the entire relocated headline tip remains removed.
- [x] Confirm the About page follows the later Bidayaat-focused clarification with Neil’s Kouponly involvement.
- Limitation: older chart points without recorded causes remain labelled as such; exact historical catalysts cannot be recovered. New moves store explanations.

## Learn, market and team refinements

- [x] Introductory result CTA now reads “Let’s learn how to invest” for either company.
- [x] Keep the level summary and slider; place Key skills at this level directly beneath the slider and update skills as it moves.
- [x] Remove the duplicate visible Find a company label while retaining an accessible search name.
- [x] Company News includes the exact saved candle headlines and explanations. Add a direct Read matching Company News action and a company filter.
- [x] Remove blue pointer-focus/tap rectangle from the graph; retain neutral keyboard focus.
- [x] Shrink share quantity to 98 × 40px with aligned estimate.
- [x] Move Aazam below Magdy and change his role to Technical Advisor.
- [x] Strengthen Neil’s bio using the attached founder execution profile: ClassMate Operations and Business Development, 385+ brands, QAR 9.8M+ GMV; retain Kouponly involvement. About copy is 389 words.
- [x] Browser-check CTA, slider order/dynamic skills, single search label, matching news link, founder order, graph styling and share-input dimensions.

## Intro animation, stable controls and Qatar story

- [x] Add a cancellable 3.6-second preparation animation for either introductory company choice, with a drawn chart, news/chart/investing stages and a count from 1 to 100 QAR before the loss reveal.
- [x] Keep the animation within existing white surfaces, support reduced-motion preferences, and cancel it when navigating away.
- [x] Reserve navigation borders and keep fonts/transforms fixed. Browser measurements show identical positions and widths across Practice, Market and Classrooms.
- [x] Remove the case-count/module-count text from the slider summary.
- [x] Remove the standalone Why did it move button from the market; expand the guide with point inspection, exact matching news links and the news filter.
- [x] Stop company-row hover/active motion, add 8px gaps and preserve the selected-row indicator. Pear remains selected when focus moves to Macrosoft, with no overlapping rows.
- [x] Rewrite Our story around financial literacy, opportunity and community impact for students across Qatar, without claiming unverified outcomes.
- [x] Remove em dashes from public page copy and replace unavailable-data dash placeholders with explicit wording.
- [x] Browser-check animation/reveal, nav geometry, row spacing, slider summary, market controls and the revised About story.

## Longer intro and restored order form

- [x] Extend introductory animation by four seconds, from 3.6 to 7.6 seconds, including chart/progress timing. Browser measured approximately 7.85 seconds including interaction latency.
- [x] Remove the thick inset selection stripe from company rows; retain a thin neutral outline and row spacing.
- [x] Remove the Company news count from markup and live-update code.
- [x] Expand the tutorial to 14 sections covering snapshot calculations, company financial inputs, candles/line/volume, chart inspection, keyboard controls, news/filtering, Look ahead, quantity, execution/spread, holdings/profit, conditions, persistence, reset/restore and simulation boundaries.
- [x] Latest override: revert the compact plus/minus ticket to the original full-width Buy/Sell tabs with a plain shares field and adjacent estimate.
- [x] Add purchasing/selling animation for 5.5 seconds before execution, then use the latest quote and available cash/holdings checks.
- [x] Reject invalid orders before showing processing; prevent duplicate submissions; allow cancellation/Escape and cancel pending processing on navigation.
- [x] Keep quotes updating during processing and document that the estimate is not a locked execution price.
- [x] Browser-test a completed buy, cancelled buy without a quantity change, and completed sale. The completed test buy/sale had no net addition to the holding.

## Synchronized intro, Doha clock and sell bounds

- [x] Drive chart drawing, marker, progress bar and QAR count from one linear animation clock, retaining the 7.6-second duration.
- [x] Add four explanatory comic status messages, including distinct merger/product-launch openings for Company A/B.
- [x] Show the current Asia/Qatar clock and date. Use Qatar timestamps for news and saved candle moves; keep Look ahead’s accelerated countdown explicitly labelled.
- [x] Set sell input maximum to shares owned, clamp typed excess quantities, and disable selling when no shares are owned. Recheck holdings at execution.
- [x] Reduce the input to 72 × 36px. Align Shares with the input and place the estimate at the right edge on matching label/value baselines.
- [x] Browser-check the animation/reveal, humorous text, zero-holding sell state, Qatar clock and field/estimate alignment. Unit-check the six-share cap and Qatar date rollover.

## Case rewards, underlined quantity and animation pacing

- [x] Award 500 QAR for each unique completed case study, including existing completions when the market opens. Review/replay does not pay twice; assigned copies share their original case reward identity.
- [x] Save the reward ledger and credited wallet together in one IndexedDB transaction under the market lock. Correct independent/classroom completions trigger awards; teacher reviews and previews do not.
- [x] Keep learning credits separate from trading P/L. Reset starts at 10,000 QAR but retains reward history; restoring a prior market preserves newer learning credits.
- [x] Replace the quantity box with an underlined number followed by “shares”, with an underline focus indicator and the estimate on the right. Preserve owned-share caps.
- [x] Keep chart/count/bar synchronized while accelerating from 40% to 90% and slowing the final 10%; add a final checking message.
- [x] Replace ClassMate in Neil’s bio with “a startup in Qatar” and use Business Development and Operations wording.
- [x] Browser-check the reward hint and error-free market load, two-share sell cap, underline styling, revised bio and slower finish (90% at about 5.6 seconds; reveal at about 7.9 seconds including tool latency).
- [x] Unit-check reward credits, replay prevention, reset/restore accounting and the animation curve.

## Replay rewards and final copy refinements

- [x] Verify local HEAD and GitHub main match before editing; working tree was clean.
- [x] Remove dots from introductory company labels and color only A red and B blue, including the chart legend labels.
- [x] Remove the holdings QAR/realized-P&L footer note and the changing-conditions helper sentence. Preserve the working holdings calculations.
- [x] Add the supplied LinkedIn links for Neil, Magdy and Aazam.
- [x] Replace piecewise linear animation pacing with a monotone cubic curve with continuous speed at both acceleration/deceleration boundaries.
- [x] Replace the completion toast with an accessible reward dialog showing the amount, Keep learning, Redo for 500 QAR and Open market.
- [x] Override the earlier once-per-case policy: every completed replay earns another 500 QAR. Store unique run identities to prevent duplicate submissions paying twice.
- [x] Preserve completion status while allowing the learner to explicitly restart a completed case; retain incorrect-answer retry behaviour.
- [x] Browser-check public letter colors and LinkedIn URLs. Signed-in replay testing was unavailable because the browser session had been signed out; automated tests cover replay credits, duplicate protection, completed-case rendering and smooth pacing.

## Dedicated mobile presentation

- [x] Phone layout across home, intro animation/outcome, levels, account forms, learning path, cases, market, classrooms, profile, About, Terms and Privacy.
- [x] Phone bottom navigation with labelled icons; compact fixed account header; footer stays in document flow. Safe-area spacing keeps controls clear of phone edges.
- [x] Touch-sized controls, 16px form fields, single-column case cards and profile/classroom forms.
- [x] Mobile market holdings cards retain every figure and accessible table roles; compact underlined share quantity, chart controls, short watchlist and a chart jump link.
- [x] Browser checks at 320px and 390px: guest login/signup, intro/outcome/level flow, signed-in path/case/classrooms/classroom editor/profile, market news/look-ahead/holdings, About/Terms/Privacy. No horizontal page overflow on checked screens.
- [x] Tablet layout checked at 1024px; desktop at 1440px retains top navigation and desktop presentation. Dark phone navigation uses the opaque theme surface.
- [x] 82 automated tests and production build pass. This pass did not send OTPs, save profile/classroom edits or place trades in the user's saved portfolio.

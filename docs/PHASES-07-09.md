# Live activities and interactive tours

Run node --test tests/*.test.mjs and node node_modules/next/dist/bin/next build --webpack. For isolated classroom checks run LIVE_QA=1 QA_PORT=4194 node qa/fixture-server.mjs on loopback. Open /?view=classrooms&student as teacher. Append &student&learner to the generated invitation in the fixture only. Production requires the authenticated role checks. No external participants were used.

## Rules and migration

- Deploy client and classroom service together. New UI sends liveVersion 2. Older commands retain the immediate start and automatic reveal protocol. Current rooms survive the additive JSON changes. Question scores are integer 70% base plus the remaining time fraction of 30%. Incorrect and missed answers score zero. Approved extra time applies to the whole class. Late quiz participants wait for the next question. Teachers reveal after lock. Equal totals share rank with skipped positions and stable join order.
- The classroom store retains the most recent 20 completed rounds per room, with teacher JSON export. Market score is final value in QAR cents. Quiz score is points. Treat exported names as private. Room deletion removes its results. Back up classroom data before upgrading. Finish live rounds before rolling the server back.
- Scenario engine 2 uses a one-second deterministic tick with a first shock at 15 seconds and later events at minute boundaries. Fixed events model fictional outcomes. Each order must match a portfolio sequence, current game and quote within three ticks and 2%. Late traders observe only. Final drawdown uses portfolio peaks including spread costs. Sector count is measured at close.
- Guided case decisions and sample purchases are rehearsals. They never submit orders, progress or rewards. The overlay closes on a live activity. Reduced motion removes the morph.

## Evidence and issues

140 tests passed and webpack production build succeeded. A local 15-way duplicate race accepted exactly one answer. Six scenario runs reached identical prices, event histories and individual results with continuous polls and reconnect. Browser checks exercised the phone guided case and market, live quiz, trade, holdings, standings and early stop. A real browser fixture answer earned 921 points, split into 700 accuracy and 221 speed. The phone market info control overlapped Exit. Removed the obsolete absolute positioning. Screenshot files beginning guided-, quiz-host-, quiz-student- and round- are fixture evidence.

Independent review is pending. Exercise real recovery, cross-device delivery, teacher timing, assistive technology and approved accommodations before release.

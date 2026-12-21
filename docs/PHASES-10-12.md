# Bidayaat engineering handoff · release held

Based on PR 9 at 5cbd7af. This follow-up is a separate local branch. Use either the bundle or the patch against that commit. No production data changed. No new SQL migrations in this increment. Keep the existing deployment available.

## Findings and implemented changes

- Startup loaded learning dependencies before visitors needed them. The learning module now loads on demand. Direct learning links preload key modules. Profile and learning requests can overlap. The curriculum remains one cached module graph once loaded, so a separate next-case download is unnecessary. Per-case splitting remains an option for slower phones.
- Live updates disturbed controls. The client preserves form state, patches prices and avoids rebuilding stable answer screens. Node streams signal fresh snapshots and polling covers unavailable streams, including the worker. Recheck worker latency and multi-instance delivery in staging. The local queue assumes one writer process.
- File writes lagged during bursts. Ordered batches now save through a temporary file and rename before acknowledging changes. Rejected operations restore the preceding checkpoint. Only joins retry transport failures. Verify results before repeating any trade.
- Three phone stylesheets were consolidated. Live controls have larger touch targets, keyboard focus improvements, status messages and chart descriptions. Large ties could overwhelm the podium. It now shows up to three people with shared rank numbers and keeps the complete standings. Quiz standings omit internal IDs in JSON.
- Remaining accessibility work includes manual keyboard, zoom, contrast, screen reader, reduced motion and timer checks on physical iOS, Android and desktop devices. Confirm spoken feedback does not interrupt the question. Verify both regular and extended timers. No accessibility certification is implied.

## Repeatable evidence

Run node --test tests/*.test.mjs and node node_modules/next/dist/bin/next build --webpack. All 145 tests and the build passed. Local server returned HTTP 200. The restore test copies a disposable classroom store, changes it, restores atomically and checks bytes and room IDs after reopening.

Run node qa/fixture-server.mjs on loopback port 4188. Open /checks and /matrix. Restart with LIVE_QA=1 for /activities. Fake authentication isolates these tests from email delivery. Nine browser flows passed. Five routes and two student activities passed 168 viewport checks across both themes. The tests check presence, width, theme and visible navigation geometry. They cannot establish comprehension or detect every overlap. See responsive.json, activities.json, browser-results.txt and screenshots.

Run QA_LATENCY_MS=100 QA_KBPS=200 QA_GZIP=1 node qa/fixture-server.mjs and open /?view=path&student&diagnostics at 390 by 844. Select Market and expand Local performance. The initial raw fixture with inline styles had a 3712 ms LCP and one failed resource. The compressed fixture with separate CSS, favicon handling and preload hints measured 1288 ms and no reported failure. Multiple variables changed. This models per-resource delays without mobile CPU limits or shared bandwidth. Confirm delivery compression on staging. Cached route and button frame samples were under 200 and 100 ms. Event durations are proxies for responsiveness. Field INP below 150 ms, CLS below 0.05, sustained 60 fps and end-to-end update time below 500 ms remain unconfirmed.

Run node qa/load.mjs then COLD=1 RETRY=1 node qa/load.mjs. Load files record 10, 30, 60, 100, 250 and 500 synthetic users through loopback HTTP and real classroom commands. Authentication infrastructure, polling fanout and production storage are excluded. The original cold burst lost 22 joins at 250 and 144 at 500. After changes, all cohorts passed integrity checks. At 500 established connections join, answer and trade p95 were 32, 284 and 406 ms. Cold 500 required 120 retries with 290 peak concurrent joins. Answer and trade concurrency reached 500 but p95 reached 583 and 624 ms. Cold 250 p95 was 26, 101 and 121 ms. Do not advertise a production capacity. Repeat with real streaming clients, reconnect storms and a disconnected host before expanding a pilot.

## Moderated study · pending

Invite through approved institutions only. Suggested invitation follows.

Would you try a short investing simulation and tell us where you get stuck? The money is virtual. Participation is optional and you can stop at any time. We are testing the product, not your investing knowledge.

Recruit ten first-time investors, ten familiar students and five teachers. Secure institutional permission and appropriate consent and assent before involving minors. Keep contact details separate. Use disposable accounts, participant codes and a private copy of qa/study.csv. Never commit completed sheets. Do not record screens by default.

Start each timer when the prompt ends with the correct starting screen loaded. Give no hints. Stop on completion or abandonment. Record help as assisted. Ask what they expected and where they hesitated.

- Show the homepage. Ask what they can do and whether money is real within 10 seconds.
- Give a quiz link. Reach the lobby within 15 seconds. From Practice open a case within 10 seconds. From Market buy one simulated share and verify the holding within 30 seconds.
- Teachers create a classroom within 30 seconds. Prepare a five-question quiz with a correct answer for each and reach the lobby within 180 seconds. Launch a competition from the hub within 60 seconds. Observe a separate 30-student session through results and refresh.

Report unassisted successes over attempts, median time, misses and anonymized comments by cohort. Block release on privacy, financial integrity or lost-work failures. Fix blocked tasks before copy issues. Repeat failed tasks on a new build with fresh participants and keep both observations.

## Staging and rollback · pending

1. Review earlier migrations against a staging clone, back up classroom, identity and portfolio data and verify restoration separately. Check guest isolation, role assignment, retention, exports, logs and account deletion. Get qualified review of investment examples and any Shariah claims.
2. Set BIDAYAAT_PILOT_TEACHERS to comma-separated approved actor IDs before enabling new activities. Unset allows normal starts. BIDAYAAT_PAUSE_STARTS=1 blocks new starts while allowing active sessions to finish. Confirm the runtime exposes these settings. They control activity starts only.
3. Validate one teacher then one class of 30. Compare host and student rankings and balances after reconnect. Wire approved aggregate monitoring for load, interactions, layout shifts, classroom propagation, errors and disconnects without names or codes. Local diagnostics are browser-only. Stop expansion on incorrect balances, duplicate answers, lost results or missed budgets.
4. Pause starts, drain sessions, preserve a current snapshot, route to the prior deployment and verify login, history, balances and joins. Reconcile any post-backup writes before restoring data. Rehearse in staging before production. The local file test covers only one storage layer.
5. Record reviewer, build, evidence link, decision and date for product, engineering, QA, privacy/security and financial content. All approvals are outstanding. No participants, staging environment or reviewers were available. No deployment or live monitoring was performed.
